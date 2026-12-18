using System;
using System.IO;
using System.Text;
using System.Threading;
using System.Diagnostics;
using System.Windows.Forms;
using System.Reflection;
[assembly: AssemblyTitle("Lane Brawl Live Session")]
[assembly: AssemblyCompany("Stail-sketch")]
[assembly: AssemblyVersion("1.0.0.3")]
// This helper only runs for the OBS session in which the installer was opened.
class Session {
 static readonly string home=AppDomain.CurrentDomain.BaseDirectory;
 static readonly string app=Path.Combine(home,"app");
 static Process Run(string cwd,string arg){
  var p=new ProcessStartInfo(Path.Combine(app,@"runtime\node.exe"),arg);
  p.WorkingDirectory=cwd;p.UseShellExecute=false;p.CreateNoWindow=true;
  p.EnvironmentVariables.Remove("NODE_OPTIONS");p.EnvironmentVariables.Remove("NODE_PATH");
  return Process.Start(p);
 }
 static Process FindOBS(){
#if QA
  if(!File.Exists(Path.Combine(Environment.GetEnvironmentVariable("APPDATA"),"test-only"))||
     !File.Exists(Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA"),"test-only")))throw new Exception("Isolated tests only");
  try{return Process.GetProcessById(Int32.Parse(Environment.GetEnvironmentVariable("LB_QA_PID")));}catch(ArgumentException){return null;}
#else
  // HasExited can require more access than a normal installer has on elevated OBS.
  // Use the process snapshot; an access error must never mean "safe to edit OBS".
  int session;
  using(var self=Process.GetCurrentProcess())session=self.SessionId;
  Process match=null;
  foreach(string name in new[]{"obs64","obs32"})
   foreach(var p in Process.GetProcessesByName(name)){
    if(match==null&&p.SessionId==session)match=p;
    else p.Dispose();
   }
  return match;
#endif
 }
 static bool IsFresh(){
  return File.GetLastWriteTimeUtc(Path.Combine(app,"live-state.js"))>DateTime.UtcNow.AddSeconds(-12);
 }
 static void Watch(Process obs){
  ulong time;
  try{time=(ulong)obs.StartTime.ToUniversalTime().ToFileTimeUtc();}
  catch(System.ComponentModel.Win32Exception){time=(ulong)obs.Id;}
  string args="service.cjs "+obs.Id+" "+(time>>32)+"-"+(uint)time;
  Process service=null;
  int restarts=0;
  try{
   while(true){
    if(service==null||service.HasExited){
     if(!IsFresh()&&restarts++<4){
      if(service!=null)service.Dispose();
      service=Run(app,args);
     }
    }
    Thread.Sleep(1800);
    using(var current=FindOBS()){if(current==null||current.Id!=obs.Id)break;}
   }
   if(service!=null)service.WaitForExit(3500);
  }finally{if(service!=null)service.Dispose();}
 }
 static int Main(){
  try{
   bool owner;
#if QA
   string gateName=@"Local\LaneBrawl-Test-"+Environment.GetEnvironmentVariable("LB_QA_PID");
#else
   string gateName=@"Local\LaneBrawl-Live-Setup";
#endif
   using(var gate=new Mutex(true,gateName,out owner)){
    if(!owner)return 0;
    while(true){
     using(var obs=FindOBS()){
      if(obs!=null){try{Watch(obs);}catch(InvalidOperationException){Thread.Sleep(500);}continue;}
     }
     Thread.Sleep(700);
     using(var retry=FindOBS()){if(retry!=null)continue;}
     using(var job=Run(home,"register.cjs finish")){
      job.WaitForExit();
      if(job.ExitCode!=0)throw new Exception("OBS 設定に登録できませんでした。");
     }
     return 0;
    }
   }
  }catch(Exception e){
   try{File.WriteAllText(Path.Combine(home,"setup-error.txt"),e.Message);}catch{}
#if !QA
   if(Process.GetProcessesByName("obs64").Length==0)MessageBox.Show("自動登録が完了しませんでした。OBS を閉じた状態で、もう一度セットアップを実行してください。","Lane Brawl");
#endif
   return 1;
  }
 }
}
