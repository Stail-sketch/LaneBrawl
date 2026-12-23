using System;
using System.IO;
using System.Drawing;
using System.Diagnostics;
using System.Text;
using System.Threading;
using System.Reflection;
using System.Web.Script.Serialization;
using Microsoft.Win32;
using System.Windows.Forms;

class StreamApp : ApplicationContext {
 internal static readonly string Home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Lane Brawl Streamlabs");
 internal static readonly string Tray=Path.Combine(Home,"StreamlabsTray.exe");
 const string Reg=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\LaneBrawlSL", Run=@"Software\Microsoft\Windows\CurrentVersion\Run";
 const string Gate=@"Local\LaneBrawlSL-Tray",CloseSignal=@"Local\LaneBrawlSL-Close";
 static readonly string shortcut=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"Lane Brawl - Streamlabs.lnk");
 internal static void SetStartup(bool on){
  using(var k=Registry.CurrentUser.CreateSubKey(Run)){
   if(on)k.SetValue("LaneBrawlStreamlabs","\""+Tray+"\"");
   else k.DeleteValue("LaneBrawlStreamlabs",false);
  }
 }
 internal static void Register(bool run){
  using(var k=Registry.CurrentUser.CreateSubKey(Reg)){
   var exe=Path.Combine(Home,"RemoveStreamlabs.exe");
   k.SetValue("DisplayName","Lane Brawl for Streamlabs");k.SetValue("DisplayVersion","1.0.7");
   k.SetValue("Publisher","Stail-sketch");k.SetValue("InstallLocation",Home);k.SetValue("DisplayIcon",Tray);
   k.SetValue("UninstallString","\""+exe+"\"");k.SetValue("NoModify",1);k.SetValue("NoRepair",1);
  }
  SetStartup(run);
  try{
   Type t=Type.GetTypeFromProgID("WScript.Shell");
   object link=t.InvokeMember("CreateShortcut",BindingFlags.InvokeMethod,null,Activator.CreateInstance(t),new object[]{shortcut});
   link.GetType().InvokeMember("TargetPath",BindingFlags.SetProperty,null,link,new object[]{Tray});
   link.GetType().InvokeMember("Save",BindingFlags.InvokeMethod,null,link,null);
  }catch{}
  Process.Start(Tray);
 }
 internal static bool IsRunning(){
  using(var app=Find())return app!=null;
 }
 static Process Find(){
  Process match=null;long start=long.MaxValue;
  int session;using(var self=Process.GetCurrentProcess())session=self.SessionId;
  foreach(string name in new[]{"Streamlabs OBS","Streamlabs Desktop"})foreach(Process p in Process.GetProcessesByName(name)){
   try{
    if(p.SessionId==session){
     long time=p.StartTime.ToFileTimeUtc();
     if(time<start){if(match!=null)match.Dispose();match=p;start=time;continue;}
    }
   }catch{}
   p.Dispose();
  }
  return match;
 }
 internal static void StopExisting(){
  EventWaitHandle handle;
  if(EventWaitHandle.TryOpenExisting(CloseSignal,out handle)){
   using(handle)handle.Set();
   using(var mutex=new Mutex(false,Gate)){
    try{if(!mutex.WaitOne(6500))throw new Exception("通知領域の Lane Brawl を終了してください。");}catch(AbandonedMutexException){}
    mutex.ReleaseMutex();
   }
   Thread.Sleep(300);
  }
 }
 static ProcessStartInfo Node(string folder,string args){
  var pi=new ProcessStartInfo(Path.Combine(folder,@"app\runtime\node.exe"),args);
  pi.WorkingDirectory=folder;pi.CreateNoWindow=true;pi.UseShellExecute=false;
  pi.EnvironmentVariables.Remove("NODE_OPTIONS");pi.EnvironmentVariables.Remove("NODE_PATH");return pi;
 }
 internal static void Settings(){
  string file=Path.Combine(Home,@"app\dock.html");
  foreach(string root in new[]{Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles)}){
   var edge=Path.Combine(root,@"Microsoft\Edge\Application\msedge.exe");
   if(File.Exists(edge)){Process.Start(edge,"--app=\""+new Uri(file).AbsoluteUri+"\" --window-size=460,660");return;}
  }
  Process.Start(file);
 }
 static void Alert(string text){MessageBox.Show(text,"Lane Brawl  |  Streamlabs",MessageBoxButtons.OK,MessageBoxIcon.Information);}
#if SLREMOVE
 [STAThread] static int Main(string[] args){
  string temp=null;
  try{
   if(IsRunning())throw new Exception("Streamlabs Desktop を終了してから削除してください。");
   if(args.Length==0){
    if(MessageBox.Show("Streamlabs 版と自動登録したソースを削除しますか？\nOBS 版とバックアップは残ります。","Lane Brawl",MessageBoxButtons.OKCancel)!=DialogResult.OK)return 0;
    var file=Path.Combine(Path.GetTempPath(),"LB-SL-"+Guid.NewGuid().ToString("N")+".exe");
    File.Copy(Application.ExecutablePath,file);Process.Start(file,"/remove "+Process.GetCurrentProcess().Id);return 0;
   }
   if(args.Length!=2||args[0]!="/remove")return 1;
   try{using(var p=Process.GetProcessById(int.Parse(args[1])))if(!p.WaitForExit(10000))return 1;}catch(ArgumentException){}
   StopExisting();
   temp=Path.Combine(Path.GetTempPath(),"LB-SL-"+Guid.NewGuid().ToString("N"));
   Directory.CreateDirectory(Path.Combine(temp,@"app\runtime"));
   foreach(var n in new[]{@"app\runtime\node.exe","register.cjs","sl-install.cjs","sl-scenes.cjs"})File.Copy(Path.Combine(Home,n),Path.Combine(temp,n));
   var psi=Node(temp,"sl-install.cjs remove");psi.RedirectStandardError=true;psi.StandardErrorEncoding=Encoding.UTF8;
   using(var p=Process.Start(psi)){string err=p.StandardError.ReadToEnd();p.WaitForExit();if(p.ExitCode!=0)throw new Exception(err);}
   SetStartup(false);Registry.CurrentUser.DeleteSubKeyTree(Reg,false);
   if(File.Exists(shortcut))File.Delete(shortcut);
   Alert("Streamlabs 版を削除しました。");return 0;
  }catch(Exception e){Alert(e.Message);return 1;}
  finally{if(temp!=null&&Directory.Exists(temp))try{Directory.Delete(temp,true);}catch{}}
 }
#endif
#if SLTRAY
 readonly NotifyIcon icon=new NotifyIcon();
 readonly System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer();
 readonly EventWaitHandle stop=new EventWaitHandle(false,EventResetMode.AutoReset,CloseSignal);
 Process child;int host=-1,attempts=0;
 static string Url(){
  var data=new JavaScriptSerializer().DeserializeObject(File.ReadAllText(Path.Combine(Home,"install.json"))) as System.Collections.Generic.Dictionary<string,object>;
  return "http://127.0.0.1:"+data["port"]+"/lane-brawl/overlay.html";
 }
 void End(){
  if(child==null)return;
  try{child.StandardInput.Close();child.WaitForExit(2800);}catch{}
  child.Dispose();child=null;
 }
 void Tick(){
  if(stop.WaitOne(0)){ExitThread();return;}
  try{
   using(var app=Find()){
    int pid=app==null?0:app.Id;
    if(pid!=host){End();host=pid;attempts=0;}
    if(pid==0){icon.Text="Lane Brawl  |  Streamlabs 起動待ち";return;}
    if(child!=null&&!child.HasExited)return;
    End();
    if(attempts>=4){icon.Text="Lane Brawl  |  接続エラー";return;}
    ulong ft=(ulong)app.StartTime.ToFileTimeUtc();
    var pi=Node(Home,"sl-host.cjs "+pid+" "+(ft>>32)+"-"+(uint)ft);
    pi.RedirectStandardInput=true;attempts++;child=Process.Start(pi);
    icon.Text="Lane Brawl  |  Streamlabs 起動中";
   }
  }catch{icon.Text="Lane Brawl  |  起動を再試行中";}
 }
 StreamApp(){
  var menu=new ContextMenuStrip();
  menu.Items.Add("Lane Brawl の設定",null,(o,e)=>Settings());
  menu.Items.Add("表示用 URL をコピー",null,(o,e)=>{try{Clipboard.SetText(Url());}catch{Alert("コピーできませんでした。");}});
  var run=new ToolStripMenuItem("Windows ログイン時に起動");
  using(var k=Registry.CurrentUser.OpenSubKey(Run))run.Checked=k!=null&&k.GetValue("LaneBrawlStreamlabs")!=null;
  run.Click+=(o,e)=>{SetStartup(!run.Checked);run.Checked=!run.Checked;};menu.Items.Add(run);
  menu.Items.Add("再接続",null,(o,e)=>{host=-1;Tick();});
  menu.Items.Add("終了",null,(o,e)=>ExitThread());
  icon.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);icon.ContextMenuStrip=menu;
  icon.DoubleClick+=(o,e)=>Settings();icon.Visible=true;
  timer.Interval=600;timer.Tick+=(o,e)=>Tick();Tick();timer.Start();
 }
 protected override void ExitThreadCore(){timer.Stop();icon.Visible=false;icon.Dispose();End();stop.Dispose();base.ExitThreadCore();}
 [STAThread] static int Main(){
  Application.EnableVisualStyles();bool first;
  using(var gate=new Mutex(true,Gate,out first)){
   if(!first){Settings();return 0;}
   Application.Run(new StreamApp());
  }
  return 0;
 }
#endif
}
