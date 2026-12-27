using System;
using System.Runtime.InteropServices;
[ComImport,Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Devices{}
[ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface Enumerator {void Skip();void GetDefaultAudioEndpoint(int flow,int role,out Endpoint endpoint);}
[ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface Endpoint {void Activate(ref Guid id,int context,IntPtr p,[MarshalAs(UnmanagedType.IUnknown)]out object o);}
[ComImport,Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface Peak {void GetPeakValue(out float level);}
class Meter {
 Peak meter;
 public Meter(){
   Endpoint device;((Enumerator)new Devices()).GetDefaultAudioEndpoint(0,0,out device);
   object o;Guid g=typeof(Peak).GUID;device.Activate(ref g,23,IntPtr.Zero,out o);meter=(Peak)o;
 }
 public double Read(){float v;meter.GetPeakValue(out v);return Math.Round(v,2);}
}
