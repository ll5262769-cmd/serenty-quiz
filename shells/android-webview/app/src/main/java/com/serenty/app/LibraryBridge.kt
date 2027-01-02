package com.serenty.app

import android.content.Intent
import android.net.Uri
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream
import java.io.RandomAccessFile
import java.util.concurrent.Executor
import org.json.JSONObject

class LibraryBridge(private val host: MainActivity, private val io: Executor,
                    private val resolve: (String, Boolean, String) -> Unit) {
    private var pending: Pair<String,File>? = null
    private fun answer(req:String, result:String="ok") = resolve(req,true,JSONObject.quote(result))
    private fun fail(req:String,e:Exception) = resolve(req,false,JSONObject.quote(e.message ?: "文件操作失败"))
    private val save = host.registerForActivityResult(ActivityResultContracts.CreateDocument("application/octet-stream")) { dest:Uri? ->
        val (req,file) = pending ?: return@registerForActivityResult
        pending=null
        if(dest==null){answer(req,"cancel");return@registerForActivityResult}
        io.execute {
            try {
                host.contentResolver.openOutputStream(dest,"wt")?.use { out -> file.inputStream().use { it.copyTo(out) } } ?: error("无法导出")
                answer(req)
            }catch(e:Exception){fail(req,e)}
        }
    }
    @JavascriptInterface
    fun command(req:String,action:String,id:String,offset:Int,data:String) {
        if(!req.matches(Regex("[a-z0-9_-]{1,70}")))return
        io.execute {
            try {
                require(id.matches(Regex("[0-9a-f-]{36}")))
                val dir=File(host.filesDir,"quiz_data/library").apply{mkdirs()}
                val f=File(dir,id)
                val tmp=File(dir,"$id.part")
                when(action){
                    "space" -> {answer(req,dir.usableSpace.toString());return@execute}
                    "write" -> {
                        require(offset in 0..270532608 && data.length<=400000 && tmp.length()==offset.toLong())
                        if(offset==0)check(tmp.createNewFile())
                        FileOutputStream(tmp,true).use {it.write(Base64.decode(data,Base64.NO_WRAP))}
                    }
                    "finish" -> {
                        check(offset>0 && tmp.isFile && tmp.length()==offset.toLong() && !f.exists())
                        FileOutputStream(tmp,true).use {it.fd.sync()}
                        check(tmp.renameTo(f))
                    }
                    "read" -> {
                        RandomAccessFile(f,"r").use {
                            it.seek(offset.toLong())
                            val bytes=ByteArray(minOf(262144L,it.length()-offset).toInt())
                            it.readFully(bytes)
                            answer(req,Base64.encodeToString(bytes,Base64.NO_WRAP))
                        }
                        return@execute
                    }
                    "remove" -> {check(!f.exists()||f.delete());check(!tmp.exists()||tmp.delete())}
                    "save" -> {
                        host.runOnUiThread {
                            try {
                                check(pending==null)
                                pending=req to f
                                save.launch(File(data).name)
                            }catch(e:Exception){if(pending?.first==req)pending=null;fail(req,e)}
                        }
                        return@execute
                    }
                    "open" -> {
                        val ext=File(data).extension.lowercase()
                        require(ext in listOf("pdf","doc","docx","xlsx","xls","ppt","pptx","txt","png","jpg","jpeg","mp3","mp4"))
                        val copy=File(host.cacheDir,"reading/$id.$ext")
                        copy.parentFile?.mkdirs()
                        f.copyTo(copy,overwrite=true)
                        val uri=FileProvider.getUriForFile(host,host.packageName+".fileprovider",copy)
                        val intent=Intent(Intent.ACTION_VIEW).setDataAndType(uri,MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "application/octet-stream")
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        host.runOnUiThread {try{host.startActivity(intent);answer(req)}catch(e:Exception){fail(req,e)}}
                        return@execute
                    }
                    else -> error("无效操作")
                }
                answer(req)
            }catch(e:Exception){fail(req,e)}
        }
    }
}
