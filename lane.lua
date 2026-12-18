-- Lane Brawl | OBS Studio for Windows
local obs=obslua
local ffi=require('ffi')
ffi.cdef[[
typedef struct {unsigned int cb; void *reserved,*desktop,*title; unsigned int x,y,w,h,cx,cy,fill,flags; unsigned short show,cbReserved; void *lpReserved,*stdinHandle,*stdoutHandle,*stderrHandle;} LB_START;
typedef struct {void *process,*thread; unsigned int id,threadId;} LB_PROCESS;
typedef struct {unsigned int low,high;} LB_TIME;
unsigned int GetCurrentProcessId(void);
void *GetCurrentProcess(void);
int GetProcessTimes(void *, LB_TIME *, LB_TIME *, LB_TIME *, LB_TIME *);
int MultiByteToWideChar(unsigned int, unsigned int, const char *, int, wchar_t *, int);
int CreateProcessW(const wchar_t *, wchar_t *, void *, void *, int, unsigned int, void *, const wchar_t *, LB_START *, LB_PROCESS *);
unsigned int WaitForSingleObject(void *,unsigned int);
int CloseHandle(void *);
unsigned int GetLastError(void);
]]
local win=ffi.load("kernel32")
local handle=nil
local attempts=0
local function wide(s)
 local a=ffi.new("wchar_t[?]",#s+1)
 if win.MultiByteToWideChar(65001,8,s,-1,a,#s+1)==0 then error("UTF-8 conversion failed") end
 return a
end
local function monitor()
 if handle~=nil then
  if win.WaitForSingleObject(handle,0)==258 then attempts=0;return end
  win.CloseHandle(handle);handle=nil
 end
 if attempts>=4 then return end
 attempts=attempts+1
 local pid=tonumber(win.GetCurrentProcessId())
 local stamp=ffi.new("LB_TIME[4]")
 win.GetProcessTimes(win.GetCurrentProcess(),stamp,stamp+1,stamp+2,stamp+3)
 local dir=script_path():gsub("/","\\")
 local exe="C:\\Program Files\\nodejs\\node.exe"
 local cmd=string.format('"%s" "%sservice.cjs" %d %d-%d',exe,dir,pid,stamp[0].high,stamp[0].low)
 local si=ffi.new("LB_START[1]");si[0].cb=ffi.sizeof("LB_START")
 local pi=ffi.new("LB_PROCESS[1]")
 if win.CreateProcessW(wide(exe),wide(cmd),nil,nil,0,0x08000000,nil,wide(dir),si,pi)==0 then
  obs.script_log(obs.LOG_WARNING,"Lane Brawl startup error: "..tonumber(win.GetLastError()));return
 end
 win.CloseHandle(pi[0].thread);handle=pi[0].process
 obs.script_log(obs.LOG_INFO,"Lane Brawl tracker started")
end
function script_description()
 return "Lane Brawl · ソロ／デュオの勝敗とLPをOBS起動時から集計します。"
end
function script_load(settings)
 monitor()
 obs.timer_add(monitor,10000)
end
function script_unload()
 obs.timer_remove(monitor)
 if handle~=nil then win.CloseHandle(handle);handle=nil end
end

