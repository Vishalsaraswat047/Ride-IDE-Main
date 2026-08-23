"""
Files Skill
============
File system operations
"""
from typing import Dict, Any, List, Optional
import os
import shutil
import glob
from pathlib import Path
from ..registry import BaseSkill, Skill


class FilesSkill:
    """File system operations"""
    
    skill_id = "files"
    name = "Files"
    description = "File system operations - read, write, copy, move, delete"
    category = "files"
    permissions = ["files.read", "files.write"]
    
    def __init__(self, config: Dict = None):
        self.config = config or {}
        self.initialized = True
    
    @property
    def skill_id(self) -> str:
        return "files"
    
    @property
    def name(self) -> str:
        return "Files"
    
    @property
    def description(self) -> str:
        return "File system operations - read, write, copy, move, delete"
    
    @property
    def category(self) -> str:
        return "files"
    
    @property
    def skill_id(self) -> str:
        return "files"
    
    @property
    def name(self) -> str:
        return "Files"
    
    @property
    def description(self) -> str:
        return "File system operations - read, write, copy, move, delete"
    
    @property
    def category(self) -> str:
        return "files"
    
    @property
    def skill_id(self) -> str:
        return "files"
    
    async def initialize(self, config: Dict = None) -> bool:
        self.config = config or {}
        self.initialized = True
        return True
    
    async def execute(self, params: Dict, context: Dict = None) -> Dict:
        """Execute file operation"""
        action = params.get("action", "read")
        
        try:
            if action == "read":
                return await self._read(params)
            elif action == "write":
                return await self._write(params)
            elif action == "append":
                return await self._append(params)
            elif action == "delete":
                return await self._delete(params)
            elif action == "copy":
                return await self._copy(params)
            elif action == "move":
                return await self._move(params)
            elif action == "list":
                return await self._list(params)
            elif action == "mkdir":
                return await self._mkdir(params)
            elif action == "exists":
                return await self._exists(params)
            elif action == "stat":
                return await self._stat(params)
            elif action == "glob":
                return await self._glob(params)
            else:
                return {"error": f"Unknown action: {action}", "success": False}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _read(self, params: Dict) -> Dict:
        path = params.get("path")
        encoding = params.get("encoding", "utf-8")
        
        if not path:
            return {"error": "Path required", "success": False}
        
        try:
            with open(params["path"], 'r', encoding=params.get("encoding", "utf-8")) as f:
                content = f.read()
            return {"success": True, "content": content}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _write(self, params: Dict) -> Dict:
        path = params.get("path")
        content = params.get("content", "")
        mode = params.get("mode", "w")
        encoding = params.get("encoding", "utf-8")
        
        if not path:
            return {"error": "Path required", "success": False}
        
        try:
            os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
            with open(path, params.get("mode", "w"), encoding=params.get("encoding", "utf-8")) as f:
                f.write(params.get("content", ""))
            return {"success": True, "path": path}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _append(self, params: Dict) -> Dict:
        path = params.get("path")
        content = params.get("content", "")
        
        if not path:
            return {"error": "Path required", "success": False}
        
        try:
            with open(params["path"], 'a') as f:
                f.write(params.get("content", ""))
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _delete(self, params: Dict) -> Dict:
        path = params.get("path")
        recursive = params.get("recursive", False)
        
        if not path:
            return {"error": "Path required", "success": False}
        
        try:
            import shutil
            if os.path.isdir(params["path"]):
                if params.get("recursive"):
                    shutil.rmtree(params["path"])
                else:
                    os.rmdir(params["path"])
            else:
                os.remove(params["path"])
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _copy(self, params: Dict) -> Dict:
        src = params.get("src") or params.get("source")
        dst = params.get("dst") or params.get("destination")
        
        if not src or not dst:
            return {"error": "Source and destination required", "success": False}
        
        try:
            import shutil
            if os.path.isdir(params["src"]):
                shutil.copytree(params["src"], params["dst"])
            else:
                shutil.copy2(params["src"], params["dst"])
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _move(self, params: Dict) -> Dict:
        src = params.get("src") or params.get("source")
        dst = params.get("dst") or params.get("destination")
        
        if not src or not dst:
            return {"error": "Source and destination required", "success": False}
        
        try:
            import shutil
            shutil.move(params["src"], params["dst"])
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _list(self, params: Dict) -> Dict:
        path = params.get("path", ".")
        pattern = params.get("pattern", "*")
        recursive = params.get("recursive", False)
        
        try:
            if params.get("recursive"):
                files = list(Path(params["path"]).rglob(params.get("pattern", "*")))
            else:
                files = list(Path(params["path"]).glob(params.get("pattern", "*")))
            
            files = [str(f) for f in files if f.is_file()]
            dirs = [str(d) for d in Path(params["path"]).iterdir() if d.is_dir()]
            
            return {
                "success": True,
                "files": files,
                "directories": dirs,
                "count": len(files) + len(dirs)
            }
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _mkdir(self, params: Dict) -> Dict:
        path = params.get("path")
        parents = params.get("parents", True)
        exist_ok = params.get("exist_ok", True)
        
        if not path:
            return {"error": "Path required", "success": False}
        
        try:
            Path(params["path"]).mkdir(parents=params.get("parents", True), 
                                       exist_ok=params.get("exist_ok", True))
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _exists(self, params: Dict) -> Dict:
        path = params.get("path")
        
        if not path:
            return {"error": "Path required", "success": False}
        
        return {"success": True, "exists": os.path.exists(params["path"])}
    
    async def _stat(self, params: Dict) -> Dict:
        path = params.get("path")
        
        if not path:
            return {"error": "Path required", "success": False}
        
        try:
            stat = os.stat(params["path"])
            return {
                "success": True,
                "size": stat.st_size,
                "modified": stat.st_mtime,
                "created": stat.st_ctime,
                "is_dir": os.path.isdir(params["path"]),
                "is_file": os.path.isfile(params["path"])
            }
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _glob(self, params: Dict) -> Dict:
        pattern = params.get("pattern", "**/*")
        root = params.get("root", ".")
        recursive = params.get("recursive", True)
        
        try:
            if params.get("recursive", True):
                files = list(Path(params.get("root", ".")).rglob(params.get("pattern", "**/*")))
            else:
                files = list(Path(params.get("root", ".")).glob(params.get("pattern", "*")))
            
            files = [str(f) for f in files if f.is_file()]
            dirs = [str(d) for d in Path(params.get("root", ".")).iterdir() if d.is_dir()]
            
            return {
                "success": True,
                "files": files,
                "directories": dirs,
                "count": len(files) + len(dirs)
            }
        except Exception as e:
            return {"error": str(e), "success": False}
    
    def get_schema(self) -> Dict:
        return {
            "id": self.skill_id,
            "name": self.name,
            "description": self.description,
            "parameters": {
                "type": "object",
                "properties": {
                    "action": {"type": "string", "enum": [
                        "read", "write", "append", "delete", "copy", "move", 
                        "list", "mkdir", "exists", "stat", "glob"
                    ]},
                    "params": {"type": "object"}
                },
                "required": ["action"]
            }
        }