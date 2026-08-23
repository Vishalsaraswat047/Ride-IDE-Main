"""
Computer Skill
==============
Desktop application control and system operations
"""
from typing import Dict, Any, List, Optional
from dataclasses import dataclass
from ..registry import BaseSkill, Skill


class ComputerSkill:
    """Desktop application control and system operations"""
    
    skill_id = "computer"
    name = "Computer"
    description = "Desktop application control, window management, system operations"
    category = "system"
    permissions = ["desktop.access", "system.access", "input.control"]
    
    def __init__(self, config: Dict = None):
        self.config = config or {}
        self.initialized = False
        self._applications = {}
    
    @property
    def skill_id(self) -> str:
        return "computer"
    
    @property
    def name(self) -> str:
        return "Computer"
    
    @property
    def description(self) -> str:
        return "Desktop application control, window management, system operations"
    
    @property
    def category(self) -> str:
        return "system"
    
    async def initialize(self, config: Dict = None) -> bool:
        """Initialize computer control"""
        self.config = config or {}
        
        try:
            # Try to import platform-specific automation libraries
            import sys
            if sys.platform == "win32":
                import pywinauto
                self._backend = "uia"
            elif sys.platform == "darwin":
                import AppKit
                self._backend = "macos"
            else:
                # Linux - use at-spi or xdotool
                self._backend = "linux"
            
            self.initialized = True
            return True
        except Exception as e:
            print(f"Computer skill initialization failed: {e}")
            return False
    
    async def execute(self, params: Dict, context: Dict = None) -> Dict:
        """Execute computer action"""
        action = params.get("action", "launch")
        
        try:
            if action == "launch":
                return await self._launch_app(params)
            elif action == "close":
                return await self._close_app(params)
            elif action == "focus":
                return await self._focus_window(params)
            elif action == "list_windows":
                return await self._list_windows()
            elif action == "screenshot":
                return await self._screenshot(params)
            elif action == "keystroke":
                return await self._keystroke(params)
            elif action == "mouse_click":
                return await self._mouse_click(params)
            elif action == "mouse_move":
                return await self._mouse_move(params)
            elif action == "get_windows":
                return await self._get_windows()
            elif action == "get_processes":
                return await self._get_processes()
            elif action == "kill_process":
                return await self._kill_process(params)
            else:
                return {"error": f"Unknown action: {action}", "success": False}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _launch_app(self, params: Dict) -> Dict:
        """Launch application"""
        app_name = params.get("app") or params.get("application")
        args = params.get("args", [])
        
        if not app_name:
            return {"error": "Application name required", "success": False}
        
        try:
            import subprocess
            if isinstance(args, str):
                args = [args]
            
            proc = await asyncio.create_subprocess_exec(
                app_name, *args,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )
            
            return {"success": True, "pid": proc.pid}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _close_app(self, params: Dict) -> Dict:
        """Close application"""
        app_name = params.get("app") or params.get("name")
        
        if not app_name:
            return {"error": "Application name required", "success": False}
        
        try:
            import subprocess
            import sys
            
            if sys.platform == "win32":
                result = subprocess.run(["taskkill", "/IM", app_name, "/F"], 
                                      capture_output=True, text=True)
            else:
                result = subprocess.run(["pkill", "-f", app_name], 
                                      capture_output=True, text=True)
            
            return {"success": result.returncode == 0, "output": result.stdout}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _focus_window(self, params: Dict) -> Dict:
        """Focus window by title or process name"""
        title = params.get("title")
        process = params.get("process")
        
        if not title and not process:
            return {"error": "Title or process required", "success": False}
        
        try:
            # Platform-specific implementation
            import sys
            if sys.platform == "win32":
                import pywinauto
                app = pywinauto.Application().connect(title_re=title or process)
                app.window().set_focus()
                return {"success": True}
            else:
                # Linux/macOS - use xdotool or applescript
                import subprocess
                if sys.platform == "darwin":
                    script = f'tell application "System Events" to set frontmost of process "{title or process}" to true'
                    subprocess.run(["osascript", "-e", script])
                else:
                    subprocess.run(["xdotool", "search", "--name", title or process, "windowactivate"])
                return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _list_windows(self) -> Dict:
        """List all open windows"""
        try:
            import sys
            
            if sys.platform == "win32":
                import pywinauto
                windows = []
                for w in pywinauto.Desktop(backend="uia").windows():
                    try:
                        windows.append({
                            "title": w.window_text(),
                            "class": w.class_name(),
                            "handle": w.handle,
                            "process_id": w.process_id()
                        })
                    except:
                        pass
                return {"success": True, "windows": windows}
            else:
                return {"success": True, "windows": [], "note": "Platform-specific implementation needed"}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _get_windows(self) -> Dict:
        """Alias for list_windows"""
        return await self._list_windows()
    
    async def _get_processes(self) -> Dict:
        """Get running processes"""
        try:
            import psutil
            processes = []
            for proc in psutil.process_iter(['pid', 'name', 'cpu_percent', 'memory_percent']):
                try:
                    processes.append(proc.info)
                except:
                    pass
            return {"success": True, "processes": processes[:50]}  # Limit to 50
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _kill_process(self, params: Dict) -> Dict:
        """Kill process by PID or name"""
        pid = params.get("pid")
        name = params.get("name")
        
        if not pid and not name:
            return {"error": "PID or name required", "success": False}
        
        try:
            import psutil
            
            if pid:
                proc = psutil.Process(pid)
                proc.terminate()
            else:
                for proc in psutil.process_iter(['pid', 'name']):
                    if proc.info['name'] == name:
                        proc.terminate()
            
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _screenshot(self, params: Dict) -> Dict:
        """Take screenshot"""
        path = params.get("path", "screenshot.png")
        region = params.get("region")  # (x, y, width, height)
        
        try:
            import pyautogui
            if region:
                screenshot = pyautogui.screenshot(region=region)
            else:
                screenshot = pyautogui.screenshot()
            
            screenshot.save(path)
            return {"success": True, "path": path}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _keystroke(self, params: Dict) -> Dict:
        """Send keystroke"""
        keys = params.get("keys", "")
        interval = params.get("interval", 0.05)
        
        if not keys:
            return {"error": "Keys required", "success": False}
        
        try:
            import pyautogui
            pyautogui.typewrite(keys, interval=interval)
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _mouse_click(self, params: Dict) -> Dict:
        """Mouse click"""
        x = params.get("x")
        y = params.get("y")
        button = params.get("button", "left")
        clicks = params.get("clicks", 1)
        
        if x is None or y is None:
            return {"error": "Coordinates required", "success": False}
        
        try:
            import pyautogui
            pyautogui.click(x, y, clicks=params.get("clicks", 1), 
                          button=params.get("button", "left"),
                          interval=params.get("interval", 0.1))
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _mouse_move(self, params: Dict) -> Dict:
        """Move mouse"""
        x = params.get("x")
        y = params.get("y")
        duration = params.get("duration", 0.5)
        
        if x is None or y is None:
            return {"error": "Coordinates required", "success": False}
        
        try:
            import pyautogui
            pyautogui.moveTo(params.get("x"), params.get("y"), duration=params.get("duration", 0.5))
            return {"success": True}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def _get_windows(self) -> Dict:
        """Alias for list_windows"""
        return await self._list_windows()
    
    async def _get_processes(self) -> Dict:
        """Alias for get_processes"""
        return await self._get_processes()
    
    async def _kill_process(self, params: Dict) -> Dict:
        """Alias for kill_process"""
        return await self._kill_process(params)
    
    def get_schema(self) -> Dict:
        return {
            "id": self.skill_id,
            "name": self.name,
            "description": self.description,
            "parameters": {
                "type": "object",
                "properties": {
                    "action": {
                        "type": "string",
                        "enum": [
                            "launch", "close", "focus", "list_windows", 
                            "screenshot", "keystroke", "mouse_click", 
                            "mouse_move", "get_windows", "get_processes", "kill_process"
                        ]
                    },
                    "params": {"type": "object"}
                },
                "required": ["action"]
            }
        }


# Alias for backward compatibility
ComputerSkill = ComputerSkill