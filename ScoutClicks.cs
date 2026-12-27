using System;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

class ScoutClicks {
    delegate IntPtr MouseProc(int code, IntPtr message, IntPtr data);
    static readonly MouseProc callback = Observe;
    [DllImport("user32.dll", SetLastError=true)] static extern IntPtr SetWindowsHookEx(int kind, MouseProc fn, IntPtr module, uint thread);
    [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr hook,int code,IntPtr message,IntPtr data);
    [DllImport("user32.dll")] static extern bool UnhookWindowsHookEx(IntPtr hook);
    [DllImport("kernel32.dll")] static extern IntPtr GetModuleHandle(string name);
    static IntPtr Observe(int code, IntPtr message, IntPtr data) {
        int m = message.ToInt32();
        if(code>=0 && m==0x202) ThreadPool.QueueUserWorkItem(delegate { Console.WriteLine("up"); });
        if(code>=0 && (m==0x201 || m==0x204 || m==0x207)) {
            int x=Marshal.ReadInt32(data), y=Marshal.ReadInt32(data,4);
            ThreadPool.QueueUserWorkItem(delegate { Console.WriteLine("{0} {1}",x,y); });
        }
        return CallNextHookEx(IntPtr.Zero,code,message,data);
    }
    static int Main() {
        var hook=SetWindowsHookEx(14,callback,GetModuleHandle(null),0);
        if(hook==IntPtr.Zero)return 1;
        var lifetime=new Thread(delegate(){ Console.ReadLine(); Environment.Exit(0); });
        lifetime.IsBackground=true;
        lifetime.Start();
        Console.WriteLine("ready");
        try { Application.Run(); } finally { UnhookWindowsHookEx(hook); }
        return 0;
    }
}

