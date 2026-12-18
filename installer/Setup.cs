using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Drawing;
using System.Reflection;
using System.Diagnostics;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using System.Threading.Tasks;
using Microsoft.Win32;
using System.Threading;
[assembly: AssemblyTitle("Lane Brawl Setup")]
[assembly: AssemblyProduct("Lane Brawl")]
[assembly: AssemblyCompany("Stail-sketch")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.1")]

class Setup : Form {
 const string reg=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\LaneBrawl";
 static readonly string local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
 static readonly string dest=Path.Combine(local,"Programs","Lane Brawl");
 static readonly string stage=Path.Combine(Path.GetTempPath(),"LaneBrawl-"+Guid.NewGuid().ToString("N"));
 static readonly JavaScriptSerializer serializer=new JavaScriptSerializer();
 static bool Running(){return Process.GetProcessesByName("obs64").Length!=0||Process.GetProcessesByName("obs32").Length!=0;}
 static void RequireClosed(){if(Running())throw new Exception("OBS Studio を終了してから、もう一度お試しください。");}
 static void Notify(string s){MessageBox.Show(s,"Lane Brawl",MessageBoxButtons.OK,MessageBoxIcon.Information);}
 static void Error(string s){MessageBox.Show(s,"Lane Brawl",MessageBoxButtons.OK,MessageBoxIcon.Warning);}
 static T Call<T>(string args){
  var psi=new ProcessStartInfo(Path.Combine(stage,@"app\runtime\node.exe"),"register.cjs "+args);
  psi.UseShellExecute=false;psi.CreateNoWindow=true;psi.WorkingDirectory=stage;
  psi.RedirectStandardOutput=true;psi.RedirectStandardError=true;psi.StandardOutputEncoding=Encoding.UTF8;psi.StandardErrorEncoding=Encoding.UTF8;
  psi.EnvironmentVariables.Remove("NODE_OPTIONS");psi.EnvironmentVariables.Remove("NODE_PATH");
  using(var p=Process.Start(psi)){
   var o=p.StandardOutput.ReadToEndAsync();var e=p.StandardError.ReadToEndAsync();
   p.WaitForExit();
   if(p.ExitCode!=0)throw new Exception(e.Result.Trim());
   return serializer.Deserialize<T>(o.Result);
  }
 }
 static void Expand(){
  using(var input=Assembly.GetExecutingAssembly().GetManifestResourceStream("setup.zip"))
  using(var zip=new ZipArchive(input,ZipArchiveMode.Read)){
   foreach(var entry in zip.Entries){
    string f=Path.GetFullPath(Path.Combine(stage,entry.FullName));
    if(!f.StartsWith(stage+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
    Directory.CreateDirectory(Path.GetDirectoryName(f));entry.ExtractToFile(f);
   }
  }
 }
 static void Register(){
  using(var k=Registry.CurrentUser.CreateSubKey(reg)){
   var exe=Path.Combine(dest,"Uninstall.exe");
   k.SetValue("DisplayName","Lane Brawl"); k.SetValue("DisplayVersion","1.0.0");
   k.SetValue("Publisher","Stail-sketch");k.SetValue("InstallLocation",dest);
   k.SetValue("DisplayIcon",exe);k.SetValue("UninstallString","\""+exe+"\"");
   k.SetValue("NoModify",1);k.SetValue("NoRepair",1);k.SetValue("URLInfoAbout","https://github.com/Stail-sketch/LaneBrawl");
  }
 }
 class Survey {public string file{get;set;}public string collection{get;set;} public string[] names{get;set;} public string[] ids{get;set;} public int selected{get;set;}}
 class Result {public bool docked{get;set;}public string title{get;set;}public bool live{get;set;}public bool already{get;set;}}
 static Result Install(Survey plan,int index){
#if QA
  if(!File.Exists(Path.Combine(Environment.GetEnvironmentVariable("APPDATA"),"test-only"))||
     !File.Exists(Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA"),"test-only")))throw new Exception("Test data only");
  bool stream=Environment.GetEnvironmentVariable("LB_QA_PID")!=null;
  var folder=Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA"),"Programs","Lane Brawl");
#else
  bool stream=Running();
  var folder=dest;
#endif
  string choice=Convert.ToBase64String(Encoding.UTF8.GetBytes(plan.ids[index]));
  var r=Call<Result>((stream?"live ":"install ")+choice+" "+Convert.ToBase64String(Encoding.UTF8.GetBytes(plan.file)));
  if(r.live){
   var p=new ProcessStartInfo(Path.Combine(folder,"Session.exe"));
   p.WorkingDirectory=folder;p.CreateNoWindow=true;p.UseShellExecute=false;
   using(var helper=Process.Start(p)){}
  }
#if !QA
  Register();
#endif
  return r;
 }
 static void Clean(){
  try{if(Directory.Exists(stage))Directory.Delete(stage,true);}catch{}
 }
 [STAThread] static int Main(string[] args){
  Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
  try{
#if REMOVE
   if(args.Length==0){
    RequireClosed();
    if(MessageBox.Show("Lane Brawl と OBS 内の登録を削除しますか？\nOBS 設定のバックアップは残ります。","Lane Brawl",MessageBoxButtons.OKCancel,MessageBoxIcon.Question)!=DialogResult.OK)return 0;
    var copy=Path.Combine(Path.GetTempPath(),"LaneBrawl-Remove-"+Guid.NewGuid().ToString("N")+".exe");
    File.Copy(Application.ExecutablePath,copy);Process.Start(copy,"/remove "+Process.GetCurrentProcess().Id);return 0;
   }
   if(args.Length!=2||args[0]!="/remove")return 1;
   try{using(var parent=Process.GetProcessById(Int32.Parse(args[1]))){if(!parent.WaitForExit(12000))throw new Exception("終了後に再実行してください。");}}catch(ArgumentException){}
#endif
   bool owner;
   using(var mutex=new Mutex(true,@"Local\LaneBrawl-Install-100",out owner)){
    if(!owner)throw new Exception("セットアップはすでに起動しています。");
    Directory.CreateDirectory(stage);
#if REMOVE
    RequireClosed();Directory.CreateDirectory(Path.Combine(stage,@"app\runtime"));
    foreach(string n in new[]{@"app\runtime\node.exe","register.cjs"})File.Copy(Path.Combine(dest,n),Path.Combine(stage,n));
    Call<object>("remove");
    Registry.CurrentUser.DeleteSubKeyTree(reg,false);
    Notify("Lane Brawl を削除しました。");
#elif QA
    Expand();var plan=Call<Survey>("survey");var result=Install(plan,plan.selected);
    File.WriteAllText(Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA"),"qa.json"),serializer.Serialize(result));
    if(args.Length>0)Call<object>("remove");
#else
    Application.Run(new Setup());
#endif
   }
   return 0;
  }catch(Exception ex){
#if QA
   Console.Error.WriteLine(ex.Message);
#else
   Error(ex.Message);
#endif
   return 1;
  }finally{Clean();}
 }
 static readonly Color mint=Color.FromArgb(109,232,200),sub=Color.FromArgb(189,198,218),ink=Color.FromArgb(17,23,33);
 Label headline,details,collection;
 Button primary,back;
 ComboBox list;
 Survey plan;
 bool busy,done,expanded;
 Label TextAt(string t,int x,int y,int w,int h,float size,Color c,bool bold){
  var l=new Label{Text=t,Left=x,Top=y,Width=w,Height=h,ForeColor=c,BackColor=Color.Transparent,AutoEllipsis=true,UseMnemonic=false,TextAlign=ContentAlignment.MiddleLeft,Font=new Font("Yu Gothic UI",size,bold?FontStyle.Bold:FontStyle.Regular)};
  Controls.Add(l);return l;
 }
 Button ActionAt(int x,int w,string t,bool hot){
  var b=new Button{Text=t,Left=x,Top=477,Width=w,Height=42,FlatStyle=FlatStyle.Flat,BackColor=hot?mint:Color.FromArgb(43,53,70),ForeColor=hot?ink:Color.White,Font=new Font("Yu Gothic UI",11,FontStyle.Bold),Cursor=Cursors.Hand};
  b.FlatAppearance.BorderSize=0;Controls.Add(b);return b;
 }
 Setup(){
  Text="Lane Brawl  |  セットアップ";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  StartPosition=FormStartPosition.CenterScreen;FormBorderStyle=FormBorderStyle.FixedDialog;
  MaximizeBox=false;ClientSize=new Size(514,545);BackColor=ink;ForeColor=Color.White;
  TextAt("LANE  BRAWL",28,17,278,38,18,mint,true);
  TextAt("OBS  /  v1.0.0",386,20,105,30,10,sub,true);
  var board=new PictureBox{Left=56,Top=57,Width=402,Height=190,SizeMode=PictureBoxSizeMode.Zoom};
  using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream("board.png"))using(var img=Image.FromStream(s))board.Image=new Bitmap(img);
  Controls.Add(board);
  headline=TextAt("セットアップを準備しています",28,251,458,40,15,Color.White,true);
  details=TextAt("OBS の設定を確認しています。",29,291,458,64,10.5f,sub,false);
  collection=TextAt("",29,360,458,29,10,mint,true);
  list=new ComboBox{Left=29,Top=394,Width=456,DropDownStyle=ComboBoxStyle.DropDownList,Font=new Font("Yu Gothic UI",12),FlatStyle=FlatStyle.Flat,BackColor=Color.FromArgb(43,53,70),ForeColor=Color.White,Visible=false};
  list.DrawMode=DrawMode.OwnerDrawFixed;list.ItemHeight=28;
  list.DrawItem+=(o,e)=>{
   int i=e.Index>=0?e.Index:list.SelectedIndex;
   bool on=(e.State&DrawItemState.Selected)!=0;
   using(var brush=new SolidBrush(on?Color.FromArgb(34,87,81):list.BackColor))e.Graphics.FillRectangle(brush,e.Bounds);
   if(i<0||i>=list.Items.Count)return;
   var rect=e.Bounds;rect.X+=7;rect.Width-=10;
   TextRenderer.DrawText(e.Graphics,list.Items[i].ToString(),list.Font,rect,Color.White,
    TextFormatFlags.VerticalCenter|TextFormatFlags.SingleLine|TextFormatFlags.NoPrefix|TextFormatFlags.EndEllipsis);
  };
  list.SelectedIndexChanged+=(o,e)=>{
   if(plan!=null&&list.SelectedIndex>=0)
    collection.Text="追加先   /   "+plan.collection+"   ›   "+plan.names[list.SelectedIndex];
  };
  Controls.Add(list);
  TextAt("インストール先   %LOCALAPPDATA%\\Programs\\Lane Brawl",29,433,456,26,9,sub,false);
  primary=ActionAt(244,241,"準備中…",true);back=ActionAt(29,130,"キャンセル",false);
  primary.Enabled=false;back.Click+=(s,e)=>Close();
  primary.Click+=async(s,e)=>{if(done){Close();return;}if(plan==null)await Prepare();else await Apply();};
  FormClosing+=(s,e)=>{if(busy)e.Cancel=true;};
  Shown+=async(s,e)=>await Prepare();
 }
 void Busy(bool value){busy=value;primary.Enabled=back.Enabled=list.Enabled=!value;}
 async Task Prepare(){
  plan=null;list.Visible=false;collection.Text="";
  Busy(true);primary.Text="確認中…";
  try{
   plan=await Task.Run(()=>{if(!expanded){Expand();expanded=true;}return Call<Survey>("survey");});
   headline.Text="OBS に Lane Brawl を追加";
   details.Text="戦績オーバーレイ、設定ドック、自動起動をまとめて登録します。設定をバックアップし、既存の表示位置を引き継ぎます。";
   collection.Text="追加先のシーン   /   "+plan.collection;
   list.Items.Clear();list.Items.AddRange(plan.names);list.SelectedIndex=plan.selected;list.Visible=true;
   if(Running()){
    headline.Text="OBS を開いたままセットアップ";
    details.Text="配信は止まりません。次の画面でドックと表示を追加できます。追加を省略した場合は、次回起動時に下のシーンへ反映します。";
   }
   primary.Text="インストール";
  }catch(Exception ex){plan=null;headline.Text="OBS の設定を確認してください";details.Text=ex.Message;primary.Text="もう一度確認";}
  finally{Busy(false);}
 }
 async Task Apply(){
  int index=list.SelectedIndex;if(index<0)return;
  Busy(true);primary.Text="登録中…";
  try{
   var result=await Task.Run(()=>Install(plan,index));
   if(result.live){done=true;Live(result);return;}
   headline.Text="インストールが完了しました";
   details.Text="OBS を起動して「"+plan.names[index]+"」を開いてください。"+(result.docked?"画面下の「"+result.title+"」ドックで表示を調整できます。":"ドックが見えない場合は、メニューの「ドック」から「"+result.title+"」を選択してください。");
   collection.Text="LoL にログインすると戦績を取得します。";
   done=true;list.Visible=false;back.Visible=false;primary.Text="閉じる";
  }catch(Exception ex){Error(ex.Message);plan=null;primary.Text="もう一度確認";}
  finally{Busy(false);}
 }
 void Live(Result result){
  foreach(Control c in Controls)c.Visible=false;
  ClientSize=new Size(514,564);
  TextAt("LANE  BRAWL",26,13,260,37,16,mint,true);
  TextAt("OBS  起動中",365,14,121,35,10,sub,true);
  TextAt("1    設定ドックを追加",27,59,452,32,14,Color.White,true);
  TextAt("OBS の「ドック」→「カスタムブラウザドック」を開きます。\n名前を「"+result.title+"」にし、URL を貼り付けて「適用」。\n開いたドックはタイトルをつかんで下段へ移動できます。",28,94,458,80,10.5f,sub,false);
  var copy=ActionAt(28,458,"ドック URL をコピー",true);copy.Top=180;
  copy.Click+=(s,e)=>{
   try{
    Clipboard.SetText(new Uri(Path.Combine(dest,@"app\dock.html")).AbsoluteUri);
    copy.Text="コピー済み   ／   OBS の URL 欄に貼り付け";
   }catch{Error("クリップボードを使用できません。もう一度お試しください。");}
  };
  TextAt("2    オーバーレイを表示",27,241,458,32,14,Color.White,true);
  TextAt("追加したいシーンの OBS プレビューへ、下のボタンをドラッグ。\n配信中のシーンなら、ドロップした時点で視聴者にも見えます。",28,276,461,54,10.5f,sub,false);
  var pos=new ComboBox{Left=29,Top=342,Width=137,DropDownStyle=ComboBoxStyle.DropDownList,Font=new Font("Yu Gothic UI",11)};
  pos.Items.AddRange(new string[]{"左上","上中央","右上","左下","下中央","右下"});pos.SelectedIndex=4;Controls.Add(pos);
  var drag=ActionAt(180,306,"ここから OBS へドラッグ",true);drag.Top=335;drag.Cursor=Cursors.SizeAll;
  var hint=TextAt(result.already?"登録済みの表示がある場合は、重ねて追加する必要はありません。":"OBS とセットアップは、どちらも通常権限で開いてください。",28,381,458,42,10,Color.FromArgb(255,217,143),false);
  drag.MouseDown+=(s,e)=>{
   if(e.Button!=MouseButtons.Left)return;
   try{
    string folder=Path.Combine(dest,"app");
    File.WriteAllText(Path.Combine(folder,"placement.js"),"window.LANE_POSITION="+pos.SelectedIndex+";");
    var data=new DataObject(DataFormats.FileDrop,new string[]{Path.Combine(folder,"Lane Brawl.html")});
    if(drag.DoDragDrop(data,DragDropEffects.Copy)!=DragDropEffects.None){
     hint.Text="OBS のプレビューで表示を確認してください。スタジオモードでは、切り替え後に配信に反映されます。";
    }else hint.Text="OBS プレビュー上にドロップしてください。OBS の権限もご確認ください。";
   }catch(Exception ex){Error(ex.Message);}
  };
  TextAt("この画面は閉じてOKです。OBS 終了時に自動起動を登録します。\n画面キャプチャ配信では設定画面の映り込みにご注意ください。",28,424,458,59,10,sub,false);
  var close=ActionAt(311,175,"閉じる",false);close.Top=498;close.Click+=(s,e)=>Close();
  var open=ActionAt(28,262,"表示ファイルの場所を開く",false);open.Top=498;
  open.Click+=(s,e)=>Process.Start("explorer.exe","/select,\""+Path.Combine(dest,@"app\Lane Brawl.html")+"\"");
 }
}
