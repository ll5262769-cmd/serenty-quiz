use base64::{engine::general_purpose::STANDARD, Engine as _};
use std::io::{Read,Seek,SeekFrom,Write};
use std::fs;
use tauri_plugin_dialog::DialogExt;

#[tauri::command]
pub async fn library_io(app:tauri::AppHandle,action:String,id:String,offset:u64,data:String)->Result<String,String>{
    if id.len()!=36 || !id.bytes().all(|b|b.is_ascii_hexdigit()||b==b'-') {return Err("文件编号无效".into())}
    let dir=super::resolve_data_dir(&app)?.0.join("library");
    tauri::async_runtime::spawn_blocking(move || -> Result<String,String>{
        if dir.is_symlink(){return Err("资料目录无效".into())}
        fs::create_dir_all(&dir).map_err(|e|e.to_string())?;
        let path=dir.join(&id);
        let tmp=dir.join(format!("{id}.part"));
        if path.is_symlink()||tmp.is_symlink(){return Err("文件路径无效".into())}
        let err=|e:std::io::Error|e.to_string();
        match action.as_str(){
            "space"=>{
                #[cfg(windows)]
                {
                    use std::os::windows::ffi::OsStrExt;
                    #[link(name="kernel32")]
                    extern "system" {
                        fn GetDiskFreeSpaceExW(path:*const u16,available:*mut u64,total:*mut u64,free:*mut u64)->i32;
                    }
                    let wide:Vec<u16>=dir.as_os_str().encode_wide().chain(Some(0)).collect();
                    let mut available=0u64;
                    // The NUL-terminated directory and writable output live through this call.
                    let ok=unsafe { GetDiskFreeSpaceExW(wide.as_ptr(),&mut available,std::ptr::null_mut(),std::ptr::null_mut()) };
                    if ok==0{return Err(err(std::io::Error::last_os_error()))}
                    return Ok(available.to_string())
                }
                #[cfg(not(windows))]
                return Ok("unknown".into())
            }
            "write"=>{
                if offset>258*1024*1024||data.len()>400000{return Err("分块过大".into())}
                let bytes=STANDARD.decode(data).map_err(|e|e.to_string())?;
                let mut f=fs::OpenOptions::new().append(true).create_new(offset==0).open(&tmp).map_err(err)?;
                if f.metadata().map_err(err)?.len()!=offset{return Err("写入中断".into())}
                f.write_all(&bytes).map_err(err)?;
            }
            "finish"=>{
                let f=fs::OpenOptions::new().write(true).open(&tmp).map_err(err)?;
                if f.metadata().map_err(err)?.len()!=offset||path.exists(){return Err("长度异常或文件已存在".into())}
                f.sync_all().map_err(err)?;drop(f);fs::rename(tmp,path).map_err(err)?;
            }
            "read"=>{
                let mut f=fs::File::open(path).map_err(err)?;
                f.seek(SeekFrom::Start(offset)).map_err(err)?;
                let mut v=Vec::new();f.take(262144).read_to_end(&mut v).map_err(err)?;
                return Ok(STANDARD.encode(v))
            }
            "remove"=>{
                for part in [path,tmp]{if part.exists(){fs::remove_file(part).map_err(err)?}}
            }
            "save"|"open"=>{
                let name=std::path::Path::new(&data).file_name().and_then(|s|s.to_str()).ok_or("无效文件名")?;
                if name.contains(':')||name.ends_with('.')||name.ends_with(' '){return Err("无效文件名".into())}
                if action=="save"{
                    let Some(p)=app.dialog().file().set_file_name(name).blocking_save_file() else{return Ok("cancel".into())};
                    fs::copy(path,p.into_path().map_err(|e|e.to_string())?).map_err(err)?;
                }else{
                    let ext=name.rsplit('.').next().unwrap_or("").to_ascii_lowercase();
                    if !matches!(ext.as_str(),"pdf"|"doc"|"docx"|"xlsx"|"xls"|"ppt"|"pptx"|"txt"|"png"|"jpg"|"jpeg"|"mp3"|"mp4"){return Err("请先导出此格式".into())}
                    let cache=std::env::temp_dir().join("serenty-read").join(&id);
                    fs::create_dir_all(&cache).map_err(err)?;
                    let copy=cache.join(format!("Serenty.{ext}"));
                    fs::copy(path,&copy).map_err(err)?;
                    use tauri_plugin_opener::OpenerExt;
                    app.opener().open_path(copy.to_string_lossy().to_string(),None::<&str>).map_err(|e|e.to_string())?;
                }
            }
            _=>return Err("不支持的操作".into())
        }
        Ok("ok".into())
    }).await.map_err(|e|e.to_string())?
}
