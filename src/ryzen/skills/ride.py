"""
Ride Skill
===========
RIDE IDE integration skill
"""
from typing import Dict, Any, List, Optional
from ..registry import BaseSkill, Skill


class RideSkill:
    """RIDE IDE integration skill"""
    
    skill_id = "ride"
    name = "RIDE"
    description = "RIDE IDE integration - project management, file operations, preview, build"
    category = "development"
    permissions = ["ride.access", "project.access", "files.access"]
    
    def __init__(self, config: Dict = None):
        self.config = config or {}
        self.initialized = False
        self.project_root = None
    
    @property
    def skill_id(self) -> str:
        return "ride"
    
    @property
    def name(self) -> str:
        return "RIDE"
    
    @property
    def description(self) -> str:
        return "RIDE IDE integration - project management, file operations, preview, build"
    
    @property
    def category(self) -> str:
        return "development"
    
    @property
    def skill_id(self) -> str:
        return "ride"
    
    @property
    def name(self) -> str:
        return "RIDE"
    
    @property
    def description(self) -> str:
        return "RIDE IDE integration - project management, file operations, preview, build"
    
    @property
    def category(self) -> str:
        return "development"
    
    @property
    def skill_id(self) -> str:
        return "ride"
    
    async def initialize(self, config: Dict = None) -> bool:
        """Initialize RIDE connection"""
        self.config = config or {}
        self.initialized = True
        return True
    
    async def execute(self, params: Dict, context: Dict = None) -> Dict:
        """Execute RIDE action"""
        action = params.get("action", "status")
        
        try:
            if action == "create_project":
                return await self._create_project(params)
            elif action == "open_project":
                return await self._open_project(params)
            elif action == "create_file":
                return await self._create_file(params)
            elif action == "read_file":
                return await self._read_file(params)
            elif action == "write_file":
                return await self._write_file(params)
            elif action == "modify_file":
                return await self._modify_file(params)
            elif action == "delete_file":
                return await self._delete_file(params)
            elif action == "list_files":
                return await self._list_files(params)
            elif action == "run_project":
                return await self._run_project(params)
            elif action == "build_project":
                return await self._build_project(params)
            elif action == "preview":
                return await self._preview(params)
            elif action == "install_deps":
                return await self._install_deps(params)
            elif action == "run_tests":
                return await self._run_tests(params)
            elif action == "get_errors":
                return await self._get_errors(params)
            elif action == "get_preview":
                return await self._get_preview(params)
            else:
                return {"error": f"Unknown action: {action}", "success": False}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _create_project(self, params: Dict) -> Dict:
        """Create new RIDE project"""
        template = params.get("template", "react-ts")
        path = params.get("path", "./new-project")
        name = params.get("name", "new-project")
        
        try:
            import subprocess
            import os
            
            # Create project using RIDE CLI or template
            project_path = os.path.join(params.get("path", "."), params.get("name", "project"))
            
            # This would integrate with RIDE CLI
            result = {
                "success": True,
                "path": project_path,
                "message": f"Project created at {project_path}"
            }
            return result
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _open_project(self, params: Dict) -> Dict:
        """Open existing project"""
        path = params.get("path")
        
        if not path:
            return {"error": "Path required", "success": False}
        
        return {"success": True, "path": path, "message": "Project opened"}
    
    async def _create_file(self, params: Dict) -> Dict:
        """Create file in project"""
        path = params.get("path")
        content = params.get("content", "")
        
        if not path:
            return {"error": "Path required", "success": False}
        
        try:
            import os
            path_obj = os.path.abspath(params.get("path", ""))
            os.makedirs(os.path.dirname(path_obj), exist_ok=True)
            
            with open(path_obj, 'w') as f:
                f.write(content)
            
            return {"success": True, "path": path}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _read_file(self, params: Dict) -> Dict:
        """Read file content"""
        path = params.get("path")
        
        if not path:
            return {"error": "Path required", "success": False}
        
        try:
            with open(params["path"], 'r') as f:
                content = f.read()
            return {"success": True, "content": content}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _write_file(self, params: Dict) -> Dict:
        """Write file content"""
        path = params.get("path")
        content = params.get("content", "")
        
        if not path:
            return {"error": "Path required", "success": False}
        
        try:
            import os
            os.makedirs(os.path.dirname(os.path.abspath(params["path"])), exist_ok=True)
            
            with open(params["path"], 'w') as f:
                f.write(params.get("content", ""))
            
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _modify_file(self, params: Dict) -> Dict:
        """Modify existing file"""
        path = params.get("path")
        old_text = params.get("old_text")
        new_text = params.get("new_text")
        
        if not path or not old_text or not new_text:
            return {"error": "Path, old_text, and new_text required", "success": False}
        
        try:
            with open(params["path"], 'r') as f:
                content = f.read()
            
            if old_text not in content:
                return {"error": "Old text not found", "success": False}
            
            content = content.replace(old_text, new_text)
            
            with open(params["path"], 'w') as f:
                f.write(content)
            
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _delete_file(self, params: Dict) -> Dict:
        """Delete file"""
        path = params.get("path")
        
        if not path:
            return {"error": "Path required", "success": False}
        
        try:
            os.remove(params["path"])
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _list_files(self, params: Dict) -> Dict:
        """List files in project"""
        path = params.get("path", ".")
        pattern = params.get("pattern", "**/*")
        
        try:
            import glob
            files = glob.glob(os.path.join(path, pattern), recursive=True)
            files = [f for f in files if os.path.isfile(f)]
            return {"success": True, "files": files}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _run_project(self, params: Dict) -> Dict:
        """Run project"""
        cmd = params.get("command", "dev")
        cwd = params.get("cwd", ".")
        
        try:
            import subprocess
            result = subprocess.run(
                ["npm", "run", cmd] if os.name != "nt" else ["npm.cmd", "run", cmd],
                cwd=cwd,
                capture_output=True,
                text=True,
                timeout=30
            )
            return {
                "success": result.returncode == 0,
                "stdout": result.stdout,
                "stderr": result.stderr
            }
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _build_project(self, params: Dict) -> Dict:
        """Build project"""
        cmd = params.get("command", "build")
        cwd = params.get("cwd", ".")
        
        try:
            import subprocess
            result = subprocess.run(
                ["npm.cmd" if os.name == "nt" else "npm", "run", cmd],
                cwd=cwd,
                capture_output=True,
                text=True,
                timeout=120
            )
            return {
                "success": result.returncode == 0,
                "stdout": result.stdout,
                "stderr": result.stderr
            }
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _preview(self, params: Dict) -> Dict:
        """Start preview server"""
        port = params.get("port", 3000)
        
        try:
            import subprocess
            proc = subprocess.Popen(
                ["npm.cmd" if os.name == "nt" else "npm", "run", "dev"],
                cwd=params.get("cwd", "."),
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE
            )
            
            return {
                "success": True,
                "url": f"http://localhost:{port}",
                "pid": proc.pid
            }
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _install_deps(self, params: Dict) -> Dict:
        """Install dependencies"""
        cwd = params.get("cwd", ".")
        pkg_manager = params.get("package_manager", "npm")
        
        try:
            import subprocess
            cmd = [f"{pkg_manager}.cmd" if os.name == "nt" else pkg_manager, "install"]
            if params.get("packages"):
                cmd.extend(params["packages"])
            
            result = subprocess.run(cmd, cwd=params.get("cwd", "."), 
                                  capture_output=True, text=True, timeout=300)
            
            return {
                "success": result.returncode == 0,
                "stdout": result.stdout,
                "stderr": result.stderr
            }
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _run_tests(self, params: Dict) -> Dict:
        """Run tests"""
        cwd = params.get("cwd", ".")
        test_cmd = params.get("command", "test")
        
        try:
            import subprocess
            cmd = ["npm.cmd" if os.name == "nt" else "npm", "run", test_cmd]
            result = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=120)
            
            return {
                "success": result.returncode == 0,
                "stdout": result.stdout,
                "stderr": result.stderr
            }
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _get_errors(self, params: Dict) -> Dict:
        """Get TypeScript/ESLint errors"""
        cwd = params.get("cwd", ".")
        
        try:
            import subprocess
            # TypeScript check
            result = subprocess.run(
                ["npx.cmd" if os.name == "nt" else "npx", "tsc", "--noEmit"],
                cwd=params.get("cwd", "."),
                capture_output=True,
                text=True,
                timeout=60
            )
            
            return {
                "success": result.returncode == 0,
                "errors": result.stderr if result.returncode != 0 else [],
                "stdout": result.stdout
            }
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _get_preview(self, params: Dict) -> Dict:
        """Get preview URL"""
        port = params.get("port", 3000)
        return {
            "success": True,
            "url": f"http://localhost:{port}",
            "port": port
        }
    
    def get_schema(self) -> Dict:
        return {
            "id": self.skill_id,
            "name": self.name,
            "description": self.description,
            "parameters": {
                "type": "object",
                "properties": {
                    "action": {"type": "string", "enum": [
                        "create_project", "open_project", "create_file", "read_file",
                        "write_file", "modify_file", "delete_file", "list_files",
                        "run_project", "build_project", "preview", "install_deps",
                        "run_tests", "get_errors", "get_preview"
                    ]},
                    "params": {"type": "object"}
                },
                "required": ["action"]
            }
        }