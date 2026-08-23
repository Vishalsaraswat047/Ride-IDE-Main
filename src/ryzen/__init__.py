"""
RYZEN - Autonomous Computer Agent for RIDE
===========================================

RYZEN is a general-purpose local computer agent that understands goals,
plans workflows, uses tools, observes results, and recovers from failures.

Architecture:
- RYZEN Neural Core (reasoning, planning, decision making)
- Goal Interpreter (natural language → structured goals)
- Task Compiler (natural language → executable task graphs)
- Agent Runtime (execution engine with observation/verification)
- Skill Registry (browser, computer, RIDE, coding, etc.)
- Agent Loop (understand → plan → execute → observe → verify → repair)
"""

from .core import RyzenCore, RyzenConfig
from .agent import RyzenAgent, RyzenConfig
from .task_compiler import TaskCompiler, TaskGraph, TaskNode
from .planner import RyzenPlanner
from .goal_interpreter import GoalInterpreter
from .agent_loop import AgentLoop

from .skills import SkillRegistry, Skill, BaseSkill
from .skills.browser import BrowserSkill
from .skills.computer import ComputerSkill
from .skills.ride import RideSkill
from .skills.coding import CodingSkill
from .skills.research import ResearchSkill
from .skills.terminal import TerminalSkill
from .skills.files import FilesSkill

from .agents import RyzenAgent
from .agents.browser import BrowserAgent
from .agents.computer import ComputerAgent
from .agents.ride import RideAgent
from .agents.coding import CodingAgent

from .runtime import RyzenRuntime
from .observation import ObservationEngine
from .verification import VerificationEngine
from .recovery import RecoveryEngine
from .memory import RyzenMemory, TaskMemory, ProjectMemory, WorkflowMemory
from .permission import PermissionManager, PermissionLevel
from .sandbox import Sandbox
from .task_compiler import TaskCompiler, TaskGraph, TaskNode
from .task_state import TaskState, TaskStatus
from .observation import ObservationEngine
from .verification import VerificationEngine
from .recovery import RecoveryEngine

__version__ = "1.0.0"
__all__ = [
    # Core
    "RyzenCore",
    "RyzenConfig",
    "RyzenAgent",
    "RyzenConfig",
    
    # Planning & Compilation
    "TaskCompiler",
    "TaskGraph", 
    "TaskNode",
    "RyzenPlanner",
    "GoalInterpreter",
    "TaskCompiler",
    "TaskGraph",
    "TaskNode",
    
    # Agent Loop
    "AgentLoop",
    
    # Skills
    "SkillRegistry",
    "Skill",
    "BaseSkill",
    "BrowserSkill",
    "ComputerSkill",
    "RideSkill",
    "CodingSkill",
    "ResearchSkill",
    "TerminalSkill",
    "FilesSkill",
    
    # Agents
    "RyzenAgent",
    "BrowserAgent",
    "ComputerAgent",
    "RideAgent",
    "CodingAgent",
    
    # Runtime
    "RyzenRuntime",
    
    # Engines
    "ObservationEngine",
    "VerificationEngine",
    "RecoveryEngine",
    
    # Memory
    "RyzenMemory",
    "TaskMemory",
    "ProjectMemory",
    "WorkflowMemory",
    
    # Security
    "PermissionManager",
    "PermissionLevel",
    "Sandbox",
    
    # Task Management
    "TaskCompiler",
    "TaskGraph",
    "TaskNode",
    "TaskState",
    "TaskStatus",
    
    # Engines
    "ObservationEngine",
    "VerificationEngine",
    "RecoveryEngine",
    
    # Memory
    "RyzenMemory",
    "TaskMemory",
    "ProjectMemory",
    "WorkflowMemory",
]

__version__ = "1.0.0"