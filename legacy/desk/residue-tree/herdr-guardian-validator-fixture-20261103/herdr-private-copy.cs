using System;
using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;
public static class HerdrPrivateCopy {
 [StructLayout(LayoutKind.Sequential)] struct SecurityAttributes {public int length; public IntPtr descriptor; public int inherit;}
 [DllImport("advapi32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool ConvertStringSecurityDescriptorToSecurityDescriptor(string sddl,uint rev,out IntPtr descriptor,out uint size);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern SafeFileHandle CreateFile(string file,uint access,uint share,ref SecurityAttributes sec,uint creation,uint flags,IntPtr template);
 [DllImport("kernel32.dll")] static extern IntPtr LocalFree(IntPtr value);
 public static void Write(string path,byte[] bytes){IntPtr sd;uint size;if(!ConvertStringSecurityDescriptorToSecurityDescriptor("D:P(A;;GA;;;SY)(A;;GA;;;OW)",1,out sd,out size))throw new Win32Exception();try{var sa=new SecurityAttributes{length=Marshal.SizeOf<SecurityAttributes>(),descriptor=sd,inherit=0};var h=CreateFile(path,0x40000000,7,ref sa,1,0x80,IntPtr.Zero);if(h.IsInvalid){h.Dispose();throw new Win32Exception();}using(var s=new FileStream(h,FileAccess.Write)){s.Write(bytes,0,bytes.Length);s.Flush(true);}}finally{LocalFree(sd);}}
}
