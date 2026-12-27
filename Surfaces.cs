using System;
using System.Text;
using System.Threading;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows.Automation;
using System.Windows.Forms;
using System.Web.Script.Serialization;
class Surfaces {
 [StructLayout(LayoutKind.Sequential)] struct Rect {public int l,t,r,b;}
 [StructLayout(LayoutKind.Sequential,Pack=1)] struct Bin {public int size;public long bytes,count;}
 delegate bool Visitor(IntPtr h,IntPtr p);
 delegate void EventFn(IntPtr h,uint ev,IntPtr w,int obj,int child,uint tid,uint t);
 [DllImport("user32")] static extern bool EnumWindows(Visitor cb,IntPtr p);
 [DllImport("user32")] static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32")] static extern bool IsIconic(IntPtr h);
 [DllImport("user32")] static extern bool IsZoomed(IntPtr h);
 [DllImport("user32")] static extern int GetWindowLong(IntPtr h,int index);
 [DllImport("user32")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr h,out int p);
 [DllImport("user32")] static extern int GetClassName(IntPtr h,StringBuilder s,int n);
 [DllImport("user32")] static extern bool GetWindowRect(IntPtr h,out Rect r);
 [DllImport("user32")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
 [DllImport("user32")] static extern IntPtr FindWindowEx(IntPtr p,IntPtr after,string cls,string title);
 [DllImport("user32")] static extern IntPtr SetWinEventHook(uint a,uint b,IntPtr m,EventFn cb,uint p,uint t,uint f);
 [DllImport("dwmapi",EntryPoint="DwmGetWindowAttribute")] static extern int Frame(IntPtr h,int a,out Rect r,int n);
 [DllImport("dwmapi",EntryPoint="DwmGetWindowAttribute")] static extern int Cloak(IntPtr h,int a,out int c,int n);
 [DllImport("shell32",CharSet=CharSet.Unicode)] static extern int SHQueryRecycleBin(string path,ref Bin info);
 static volatile bool dirty=true;
 static IntPtr desktop,explorer;
 static volatile IntPtr front;
 static HashSet<string> excluded=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
 static Dictionary<int,string> names=new Dictionary<int,string>();
 static HashSet<IntPtr> bars=new HashSet<IntPtr>();
 static EventFn events=Changed;
 static void Changed(IntPtr h,uint ev,IntPtr w,int obj,int child,uint tid,uint t){
   if(obj!=0||child!=0)return;
   int pid;GetWindowThreadProcessId(w,out pid);string n;
   if(names.TryGetValue(pid,out n)&&n=="Scout")return;
   dirty=true;
 }
 static string Class(IntPtr h){var s=new StringBuilder(128);GetClassName(h,s,128);return s.ToString();}
 static void Emit(object o){Console.WriteLine(new JavaScriptSerializer().Serialize(o));}
 static string App(IntPtr h){
    int id;GetWindowThreadProcessId(h,out id);string n;
    if(!names.TryGetValue(id,out n)){
      try{using(var p=Process.GetProcessById(id))n=p.ProcessName;}catch{n="unknown";}
      names[id]=n;
    }
    return n;
 }
 static void Scan(){
   dirty=false;var active=GetForegroundWindow();front=active;
   var windows=new List<object>();var task=new List<object>();var handles=new HashSet<IntPtr>();
   var app=App(active);bool block=excluded.Contains(app);
   explorer=IntPtr.Zero;
   EnumWindows(delegate(IntPtr h,IntPtr p){
     if(!IsWindowVisible(h)||IsIconic(h))return true;
     string c=Class(h);
     if(c=="Progman"||c=="WorkerW"){
       var def=FindWindowEx(h,IntPtr.Zero,"SHELLDLL_DefView",null);
       if(def!=IntPtr.Zero)desktop=FindWindowEx(def,IntPtr.Zero,"SysListView32",null);
       return true;
     }
     Rect r;if(!GetWindowRect(h,out r))return true;
     if(c=="Shell_TrayWnd"||c=="Shell_SecondaryTrayWnd"){
       handles.Add(h);task.Add(new[]{r.l,r.t,r.r,r.b});return true;
     }
     if(block||(GetWindowLong(h,-20)&128)!=0||r.r-r.l<105||r.b-r.t<55)return true;
     int hidden;if(Cloak(h,14,out hidden,4)==0&&hidden!=0)return true;
     string n=App(h);
     if(n=="Scout"||n=="ScoutClicks"||n=="Surfaces"||excluded.Contains(n))return true;
     Rect f;if(Frame(h,9,out f,16)==0)r=f;
     bool folder=c=="CabinetWClass"||c=="ExploreWClass";
     if(folder&&h==active)explorer=h;
     windows.Add(new{id=h.ToInt64(),app=n,rect=new[]{r.l,r.t,r.r,r.b},active=h==active,max=IsZoomed(h),folder,dialog=c=="#32770"&&n=="explorer"});
     return true;
   },IntPtr.Zero);
   lock(sync){bars=handles;}
   Emit(new{kind="windows",windows,task,block,active=block?"":app});
 }
  [DllImport("oleacc.dll")]static extern int AccessibleObjectFromWindow(IntPtr h,uint id,ref Guid iid,[MarshalAs(UnmanagedType.Interface)]out Accessibility.IAccessible obj);
 [DllImport("oleacc.dll")]static extern int AccessibleChildren(Accessibility.IAccessible a,int start,int count,[Out,MarshalAs(UnmanagedType.LPArray,SizeParamIndex=2)]object[] kids,out int got);
 static void Legacy(Accessibility.IAccessible a,List<int[]> buttons,int depth){
   if(depth>5||buttons.Count>100)return;
   int count=Math.Min(100,a.accChildCount),got;
   if(count<=0)return;
   object[] kids=new object[count];AccessibleChildren(a,0,count,kids,out got);
   for(int i=0;i<got;i++)try{
     var sub=kids[i] as Accessibility.IAccessible;var obj=sub??a;object id=sub==null?kids[i]:0;
     int x,y,w,h;obj.accLocation(out x,out y,out w,out h,id);
     if(w>=26&&w<=180&&h>20&&h<115)buttons.Add(new[]{x,y,x+w,y+h});
     else if(sub!=null)Legacy(sub,buttons,depth+1);
   }catch{}
 }
 static void Audio(){
   while(true)try{
     var m=new Meter();double last=-1;
     while(true){double level=m.Read();if(level!=last){Emit(new{kind="audio",level});last=level;}Thread.Sleep(110);}
   }catch{Thread.Sleep(5000);}
 }
 static object sync=new object();
 static int[] Box(AutomationElement e){
   var r=e.Current.BoundingRectangle;if(r.IsEmpty||r.Width<2||r.Height<2||r.Width>2000)return null;
   return new[]{(int)r.Left,(int)r.Top,(int)r.Right,(int)r.Bottom};
 }
 static bool useIcons,useTask,useExplorer;
  static string AppSafe(IntPtr h){int id;GetWindowThreadProcessId(h,out id);using(var p=Process.GetProcessById(id))return excluded.Contains(p.ProcessName)?"":p.ProcessName;}
 static void Items(){
   int lastView=0;
   int cycle=0;long bin=-1;IntPtr last=IntPtr.Zero;
   while(true){
     try{
              var h=explorer;
       if(useExplorer&&front!=IntPtr.Zero&&Class(front)=="#32770"&&AppSafe(front)=="explorer"){
         var dialog=AutomationElement.FromHandle(front);
         var progress=dialog.FindFirst(TreeScope.Descendants,new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.ProgressBar));
         object rp;if(progress!=null&&progress.TryGetCurrentPattern(RangeValuePattern.Pattern,out rp)){
           var value=((RangeValuePattern)rp).Current;Emit(new{kind="progress",value=(value.Value-value.Minimum)/Math.Max(1,value.Maximum-value.Minimum)});
         }
       }
       if(useExplorer&&h!=IntPtr.Zero&&h==GetForegroundWindow()){
         var root=AutomationElement.FromHandle(h);
         var list=root.FindFirst(TreeScope.Descendants,new PropertyCondition(AutomationElement.ClassNameProperty,"UIItemsView"));
         if(list!=null){
           int view=17;foreach(int part in list.GetRuntimeId())view=unchecked(view*31+part);
           if(last==h&&lastView!=0&&view!=lastView)Emit(new{kind="folder"});
           lastView=view;
         }
         int[] selection=null;object pat;
         if(list!=null&&list.TryGetCurrentPattern(SelectionPattern.Pattern,out pat)){
           var selected=((SelectionPattern)pat).Current.GetSelection();
           if(selected.Length>0)selection=Box(selected[0]);
         }
         if(h==GetForegroundWindow())Emit(new{kind="selection",id=h.ToInt64(),selection,visit=h!=last});
       }
       last=h;
       if(cycle++%6==0){
         if(useExplorer&&!excluded.Contains("explorer")){
           var b=new Bin{size=Marshal.SizeOf(typeof(Bin))};
           if(SHQueryRecycleBin(null,ref b)==0){if(bin>0&&b.count==0)Emit(new{kind="empty"});bin=b.count;}
         }
         if(!excluded.Contains("explorer")&&useIcons&&desktop!=IntPtr.Zero){
           var icons=new List<int[]>();var root=AutomationElement.FromHandle(desktop);
           var walker=TreeWalker.ControlViewWalker;var e=walker.GetFirstChild(root);
           for(int i=0;e!=null&&i<100;i++,e=walker.GetNextSibling(e)){
             if(e.Current.ControlType!=ControlType.ListItem)continue;
             var box=Box(e);if(box!=null)icons.Add(box);
           }
           Emit(new{kind="icons",icons});
         }
         if(!excluded.Contains("explorer")&&useTask){
           var buttons=new List<int[]>();int[] start=null;
           HashSet<IntPtr> handles;lock(sync)handles=bars;
           foreach(var bar in handles){
                          var tray=FindWindowEx(bar,IntPtr.Zero,"ReBarWindow32",null);
             if(tray!=IntPtr.Zero){
               var tasks=FindWindowEx(tray,IntPtr.Zero,"MSTaskSwWClass",null);
               var list=FindWindowEx(tasks,IntPtr.Zero,"MSTaskListWClass",null);
               var guid=typeof(Accessibility.IAccessible).GUID;Accessibility.IAccessible obj;
               if(list!=IntPtr.Zero&&AccessibleObjectFromWindow(list,0xfffffffc,ref guid,out obj)==0)Legacy(obj,buttons,0);
             }
             var root=AutomationElement.FromHandle(bar);
             var els=root.FindAll(TreeScope.Descendants,new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.Button));
             foreach(AutomationElement el in els){
               var box=Box(el);if(box==null)continue;
               if(el.Current.AutomationId=="Start"||el.Current.ClassName=="Start")start=box;
               if(box[2]-box[0]>=28&&box[2]-box[0]<170)buttons.Add(box);
             }
           }
           Emit(new{kind="buttons",buttons,start});
         }
       }
     }catch(Exception){}
     Thread.Sleep(1150);
   }
 }
 [MTAThread] static void Main(string[] args){
   SetProcessDpiAwarenessContext(new IntPtr(-4));
   useIcons=args[0]=="1";useTask=args[1]=="1";useExplorer=args[2]=="1";
   if(args[3]=="1"){var audio=new Thread(Audio);audio.IsBackground=true;audio.Start();}
   for(int i=4;i<args.Length;i++)excluded.Add(args[i]);
   var life=new Thread(delegate(){Console.ReadLine();Environment.Exit(0);});life.IsBackground=true;life.Start();
   SetWinEventHook(3,3,IntPtr.Zero,events,0,0,2);
   SetWinEventHook(0x8000,0x8003,IntPtr.Zero,events,0,0,2);
   SetWinEventHook(0x800B,0x800B,IntPtr.Zero,events,0,0,2);
   Scan();var worker=new Thread(Items);worker.IsBackground=true;worker.Start();
   int count=0;var timer=new System.Windows.Forms.Timer{Interval=60};
   timer.Tick+=delegate{if(++count%240==0)names.Clear();if(dirty||count%25==0||front!=GetForegroundWindow())Scan();};
   timer.Start();Application.Run();
 }
}

