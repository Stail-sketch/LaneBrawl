using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Text;

partial class Setup {
 class SLResult {
  public bool automatic{get;set;}
  public bool live{get;set;}
  public string url{get;set;}
 }
 static SLResult AddSL(Survey plan,int index,bool live,string command="install"){
  string param=serializer.Serialize(new{file=plan.file,scene=plan.ids[index],live=live});
  return Call<SLResult>(command+" "+Convert.ToBase64String(Encoding.UTF8.GetBytes(param)),"sl-install.cjs");
 }
#if QA
 static int TestStreamlabs(string[] args){
  var localRoot=Environment.GetEnvironmentVariable("LOCALAPPDATA");
  if(!File.Exists(Path.Combine(localRoot,"test-only"))||!File.Exists(Path.Combine(Environment.GetEnvironmentVariable("APPDATA"),"test-only")))throw new Exception("Tests only");
  Expand();
  if(args.Length>1&&args[1]=="screen"){
   using(var form=new TargetPicker()){
    form.Opacity=0;form.ShowInTaskbar=false;form.Show();Application.DoEvents();
    using(var bmp=new Bitmap(form.Width,form.Height)){
     form.DrawToBitmap(bmp,new Rectangle(0,0,bmp.Width,bmp.Height));bmp.Save(Path.Combine(localRoot,"Setup.png"));
    }
    form.Close();
   }
   return 0;
  }
  if(args.Length>1&&args[1]=="remove"){Call<object>("remove","sl-install.cjs");return 0;}
  var sl=Call<Survey>("survey","sl-install.cjs");
  var result=AddSL(sl,sl.selected,args.Length>1&&args[1]=="live");
  File.WriteAllText(Path.Combine(localRoot,"qa-sl.json"),serializer.Serialize(result));return 0;
 }
#endif
 class TargetPicker : Form {
  readonly Button[] choice=new Button[3];
  readonly Button next,cancel,copy,settings;
  readonly Label title,info,tag;
  readonly CheckBox startup;
  readonly ComboBox scenes;
  Survey plan;int mode;bool busy,done;
  SLResult result;
  public bool IncludeOBS{get{return mode!=1;}}
  Label TextBlock(int y,int height,string text,float size,Color color,bool bold=false){
   var l=new Label{Left=26,Top=y,Width=492,Height=height,Text=text,ForeColor=color,AutoEllipsis=true,UseMnemonic=false,
    TextAlign=ContentAlignment.MiddleLeft,Font=new Font("Yu Gothic UI",size,bold?FontStyle.Bold:FontStyle.Regular)};
   Controls.Add(l);return l;
  }
  Button Btn(int x,int y,int w,string text,bool hot=false){
   var b=new Button{Left=x,Top=y,Width=w,Height=42,Text=text,FlatStyle=FlatStyle.Flat,Cursor=Cursors.Hand,
    ForeColor=hot?ink:Color.White,BackColor=hot?mint:Color.FromArgb(40,52,72),Font=new Font("Yu Gothic UI",10.5f,FontStyle.Bold)};
   b.FlatAppearance.BorderSize=0;Controls.Add(b);return b;
  }
  public TargetPicker(){
   Text="Lane Brawl  |  セットアップ";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
   StartPosition=FormStartPosition.CenterScreen;FormBorderStyle=FormBorderStyle.FixedDialog;
   MaximizeBox=false;ClientSize=new Size(544,590);BackColor=ink;ForeColor=Color.White;
   TextBlock(14,40,"LANE  BRAWL",18,mint,true);
   var ver=TextBlock(20,30,"v1.0.4",10,sub,true);ver.Width=80;ver.Left=439;ver.TextAlign=ContentAlignment.MiddleRight;ver.BringToFront();
   var pic=new PictureBox{Left=102,Top=52,Width=340,Height=160,SizeMode=PictureBoxSizeMode.Zoom};
   using(var f=Assembly.GetExecutingAssembly().GetManifestResourceStream("board.png"))using(var img=Image.FromStream(f))pic.Image=new Bitmap(img);
   Controls.Add(pic);
   title=TextBlock(210,36,"配信ソフトを選択",15,Color.White,true);
   string[] names={"OBS Studio","Streamlabs Desktop","両方"};
   int[] widths={142,212,116};int left=26;
   for(int i=0;i<3;i++){int n=i;choice[i]=Btn(left,254,widths[i],names[i]);choice[i].Click+=(o,e)=>SelectMode(n);left+=widths[i]+10;}
   tag=TextBlock(306,30,"",10,mint,true);
   scenes=new ComboBox{Left=26,Top=340,Width=490,DropDownStyle=ComboBoxStyle.DropDownList,Font=new Font("Yu Gothic UI",12),BackColor=Color.FromArgb(43,53,70),ForeColor=Color.White,FlatStyle=FlatStyle.Flat};Controls.Add(scenes);
   info=TextBlock(379,85,"",10,sub);
   startup=new CheckBox{Text="Windows ログイン時に常駐し、Streamlabs の起動を検知",Checked=true,Left=26,Top=467,Width=490,Height=34,Font=new Font("Yu Gothic UI",10)};Controls.Add(startup);
   next=Btn(257,521,259,"次へ",true);cancel=Btn(26,521,153,"キャンセル");
   copy=Btn(26,452,235,"表示用 URL をコピー");settings=Btn(275,452,241,"設定画面を開く");
   copy.Visible=settings.Visible=false;
   copy.Click+=(o,e)=>{try{Clipboard.SetText(result.url);copy.Text="コピーしました";}catch{Error("コピーできませんでした。");}};
   settings.Click+=(o,e)=>{try{StreamApp.Settings();}catch(Exception ex){Error(ex.Message);}};
   cancel.Click+=(o,e)=>Close();next.Click+=async(o,e)=>await Proceed();
   FormClosing+=(o,e)=>{if(busy)e.Cancel=true;};
   plan=Call<Survey>("survey","sl-install.cjs");
   scenes.Items.AddRange(plan.names);scenes.SelectedIndex=plan.selected;
   SelectMode(1);
  }
  void SelectMode(int n){
   mode=n;for(int i=0;i<3;i++){choice[i].BackColor=i==n?mint:Color.FromArgb(40,52,72);choice[i].ForeColor=i==n?ink:Color.White;}
   bool sl=n!=0;
   startup.Visible=scenes.Visible=sl;
   tag.Text=sl?"Streamlabs の追加先   /   "+plan.collection:"OBS Studio";
   info.Text=!sl?"次の画面で追加先のシーンを選べます。":String.IsNullOrEmpty(plan.file)?
    "シーンを取得できませんでした。Streamlabs で初期設定を済ませて終了してから再実行すると自動追加を試せます。このまま進む場合は URL で追加してください。":
    (StreamApp.IsRunning()?"選択中のシーンに追加します。配信中は視聴者にも表示されます。":"選んだシーンをバックアップして、画面下中央に自動追加します。")+
    "\n"+(n==2?"続いて OBS Studio の追加先を選べます。":"設定画面は通知領域のアイコンから開けます。");
   next.Text=!sl?"次へ":"インストール";
  }
  async Task Proceed(){
   if(done||mode==0){DialogResult=DialogResult.OK;Close();return;}
   int index=scenes.SelectedIndex;if(index<0)return;
   busy=true;next.Text="登録中…";next.Enabled=cancel.Enabled=scenes.Enabled=startup.Enabled=false;
   foreach(var b in choice)b.Enabled=false;
   try{
    bool run=startup.Checked;
    result=await Task.Run(()=>{
     StreamApp.StopExisting();
     var r=AddSL(plan,index,StreamApp.IsRunning());
     StreamApp.Register(run);
     if(r.live&&!String.IsNullOrEmpty(plan.file)){
      try{return AddSL(plan,index,true,"attach");}catch{return r;}
     }
     return r;
    });
    done=true;title.Text="Streamlabs 版をインストールしました";
    foreach(var b in choice)b.Visible=false;
    startup.Visible=scenes.Visible=false;copy.Visible=settings.Visible=true;
    tag.Top=261;tag.Text=result.automatic?"追加済み   /   "+scenes.SelectedItem:"ソース一覧を確認してください";
    info.Top=298;info.Height=140;
    info.Text=(result.automatic?"Streamlabs Desktop で選んだシーンを開いてください。位置とサイズは自由に変更できます。":
     "自動追加を確認できませんでした。「LANE | Solo Duo」がない場合は、ソースの ＋ → ブラウザソース で下の URL を貼り付けてください。幅 320、高さ 152 です。")+
     "\n設定は通知領域のアイコンをダブルクリック。"+(run?"":"次回はスタートメニューから Lane Brawl を起動してください。");
    cancel.Visible=false;next.Text=IncludeOBS?"OBS の設定へ":"閉じる";
   }catch(Exception ex){Error(ex.Message);SelectMode(mode);}
   finally{busy=false;next.Enabled=cancel.Enabled=scenes.Enabled=startup.Enabled=true;foreach(var b in choice)b.Enabled=true;}
  }
 }
}
