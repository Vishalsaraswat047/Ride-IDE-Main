"""
Terminal Skill
==============
Terminal command execution
"""
from typing import Dict, Any, List, Optional
from ..registry import BaseSkill, Skill


class TerminalSkill:
    """Terminal command execution"""
    
    skill_id = "terminal"
    name = "Terminal"
    description = "Terminal command execution and shell operations"
    category = "system"
    permissions = ["terminal.execute", "system.access"]
    
    def __init__(self, config: Dict = None):
        self.config = config or {}
        self.initialized = True
    
    @property
    def skill_id(self) -> str:
        return "terminal"
    
    @property
    def name(self) -> str:
        return "Terminal"
    
    @property
    def description(self) -> str:
        return "Terminal command execution and shell operations"
    
    @property
    def category(self) -> str:
        return "system"
    
    @property
    def skill_id(self) -> str:
        return "terminal"
    
    @property
    def name(self) -> str:
        return "Terminal"
    
    @property
    def description(self) -> str:
        return "Terminal command execution and shell operations"
    
    @property
    def category(self) -> str:
        return "system"
    
    @property
    def skill_id(self) -> str:
        return "terminal"
    
    async def initialize(self, config: Dict = None) -> bool:
        self.config = config or {}
        self.initialized = True
        return True
    
    async def execute(self, params: Dict, context: Dict = None) -> Dict:
        """Execute terminal command"""
        command = params.get("command", "")
        cwd = params.get("cwd", ".")
        timeout = params.get("timeout", 60)
        shell = params.get("shell", True)
        env = params.get("env", {})
        
        if not command:
            return {"error": "Command required", "success": False}
        
        try:
            import subprocess
            import os
            
            env = os.environ.copy()
            env.update(self.config.get("env", {}))
            env.update(params.get("env", {}))
            
            result = subprocess.run(
                command,
                cwd=params.get("cwd", "."),
                shell=params.get("shell", True),
                capture_output=True,
                text=True,
                timeout=timeout,
                env=env
            )
            
            return {
                "success": result.returncode == 0,
                "stdout": result.stdout,
                "stderr": result.stderr,
                "returncode": result.returncode
            }
        except subprocess.TimeoutExpired:
            return {"error": "Command timed out", "success": False}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def execute(self, params: Dict, context: Dict = None) -> Dict:
        """Execute terminal command"""
        return await self._execute_command(params)
    
    async def _execute_command(self, params: Dict) -> Dict:
        """Execute command with streaming output"""
        command = params.get("command", "")
        cwd = params.get("cwd", ".")
        timeout = params.get("timeout", 60)
        shell = params.get("shell", True)
        env = params.get("env", {})
        
        if not command:
            return {"error": "Command required", "success": False}
        
        try:
            import subprocess
            import os
            
            env = os.environ.copy()
            env.update(self.config.get("env", {}))
            env.update(params.get("env", {}))
            
            result = subprocess.run(
                command,
                cwd=params.get("cwd", "."),
                shell=params.get("shell", True),
                capture_output=True,
                text=True,
                timeout=timeout,
                env=env
            )
            
            return {
                "success": result.returncode == 0,
                "stdout": result.stdout,
                "stderr": result.stderr,
                "returncode": result.returncode
            }
        except subprocess.TimeoutExpired:
            return {"error": "Command timed out", "success": False}
        except Exception as e:
            return {"error": str(e), "success": False}
    
    async def execute(self, params: Dict, context: Dict = None) -> Dict:
        """Execute terminal command"""
        return await self._execute_command(params)
    
    def get_schema(self) -> Dict:
        return {
            "id": self.skill_id,
            "name": self.name,
            "description": self.description,
            "parameters": {
                "type": "object",
                "properties": {
                    "command": {"type": "string"},
                    "cwd": {"type": "string"},
                    "timeout": {"type": "integer"},
                    "shell": {"type": "boolean"},
                    "env": {"type": "object"}
                },
                "required": ["command"]
            }
        }