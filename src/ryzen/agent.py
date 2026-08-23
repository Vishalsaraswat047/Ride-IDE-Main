"""
RYZEN Agent - Main Agent Class
==============================
The main RYZEN agent that ties everything together
"""
from dataclasses import dataclass, field
from typing import Dict, List, Any, Optional, Callable
from enum import Enum
import asyncio
import uuid
import logging

from .core import RyzenCore, RyzenConfig
from .goal_interpreter import GoalInterpreter, GoalInterpretation
from .task_compiler import TaskCompiler, TaskGraph, TaskNode
from .agent_loop import AgentLoop
from .skills import SkillRegistry, skill_registry
from .skills.browser import BrowserSkill
from .skills.computer import ComputerSkill
from .skills.ride import RideSkill
from .skills.coding import CodingSkill
from .skills.research import ResearchSkill
from .skills.terminal import TerminalSkill
from .skills.files import FilesSkill
from .skills.email import EmailSkill
from .skills.calendar import CalendarSkill
from .skills.documents import DocumentsSkill
from .task_compiler import TaskCompiler, TaskGraph
from .task_state import TaskState, TaskStatus, TaskStateManager, task_state_manager
from .observation import ObservationEngine
from .verification import VerificationEngine
from .recovery import RecoveryEngine
from .memory import RyzenMemory, TaskMemory, ProjectMemory, WorkflowMemory, get_memory
from .observation import ObservationEngine
from .verification import VerificationEngine
from .recovery import RecoveryEngine
from .memory import get_memory
from .skills import skill_registry
from .skills.browser import BrowserSkill
from .skills.computer import ComputerSkill
from .skills.ride import RideSkill
from .skills.coding import CodingSkill
from .skills.research import ResearchSkill
from .skills.terminal import TerminalSkill
from .skills.files import FilesSkill
from .skills.email import EmailSkill
from .skills.calendar import CalendarSkill
from .skills.documents import DocumentsSkill
from .task_compiler import TaskCompiler, TaskGraph
from .task_state import TaskState, TaskStatus, TaskStateManager
from .observation import ObservationEngine
from .verification import VerificationEngine
from .recovery import RecoveryEngine
from .memory import get_memory, get_task_memory, get_project_memory, get_workflow_memory

logger = logging.getLogger(__name__)


class AgentState(Enum):
    IDLE = "idle"
    UNDERSTANDING = "understanding"
    PLANNING = "planning"
    RETRIEVING = "retrieving"
    EXECUTING = "executing"
    OBSERVING = "observing"
    VERIFYING = "verifying"
    REPAIRING = "recovering"
    COMPLETED = "completed"
    ERROR = "error"


@dataclass
class AgentStep:
    state: AgentState
    description: str
    input_data: Dict = None
    output_data: Dict = None
    success: bool = True
    error: str = ""
    timestamp: str = None


@dataclass
class AgentResult:
    task_id: str
    success: bool
    steps: List
    final_output: Dict = None
    execution_time: float
    error: str = ""


class RyzenAgent:
    """
    Main RYZEN Agent - The autonomous agent that ties everything together
    
    RYZEN is the autonomous agent that:
    1. Understands user goals
    2. Plans execution strategies
    3. Executes tasks using tools/skills
    3. Observes results
    4. Verifies outcomes
    5. Recovers from failures
    6. Completes tasks
    """
    
    def __init__(
        self,
        config: Dict = None,
        model_path: str = "",
        use_speculative: bool = True
    ):
        self.config = config or {}
        self.model_path = model_path
        self.use_speculative = use_speculative
        
        # Core components
        self.core = None
        self.goal_interpreter = None
        self.task_compiler = None
        self.agent_loop = None
        self.skill_registry = None
        self.observation_engine = None
        self.verification_engine = None
        self.recovery_engine = None
        self.memory = None
        self.task_state_manager = None
        self.skill_registry = None
        
        # Skills
        self.browser_skill = None
        self.computer_skill = None
        self.ride_skill = None
        self.coding_skill = None
        self.research_skill = None
        self.terminal_skill = None
        self.files_skill = None
        self.email_skill = None
        self.calendar_skill = None
        self.documents_skill = None
        self.terminal_skill = None
        self.files_skill = None
        
        # Agent state
        self.state = "idle"
        self.current_task = None
        self.current_task_id = None
        self.task_graph = None
        self.current_step = 0
        self.total_steps = 0
        
        # Skills registry
        self.skill_registry = None
        
        # Engines
        self.observation_engine = None
        self.verification_engine = None
        self.recovery_engine = None
        self.memory = None
        self.task_state_manager = None
        
        # Skills
        self.browser_skill = None
        self.computer_skill = None
        self.ride_skill = None
        self.coding_skill = None
        self.research_skill = None
        self.terminal_skill = None
        self.files_skill = None
        
        # Agents
        self.browser_agent = None
        self.computer_agent = None
        self.ride_agent = None
        self.coding_agent = None
        self.browser_agent = None
        self.computer_agent = None
        
        # Engines
        self.observation_engine = None
        self.verification_engine = None
        self.recovery_engine = None
        self.memory = None
        self.task_state_manager = None
        
        # Runtime state
        self.state = "idle"
        self.current_task = None
        self.current_task_id = None
        self.task_graph = None
        self.current_step = 0
        self.total_steps = 0
        self.skill_registry = None
        
        # Skills
        self.skills = {}
        
        # Agent loop
        self.agent_loop = None
        
        # Configuration
        self.config = {}
        
        logger.info("RYZEN Agent initialized")
    
    async def initialize(self, config: Dict = None) -> bool:
        """Initialize RYZEN agent and all components"""
        self.config = config or {}
        
        try:
            # Initialize core
            from .core import RyzenCore, RyzenConfig
            core_config = RyzenConfig()
            self.core = RyzenCore(core_config)
            await self.core.load_model()
            
            # Initialize goal interpreter
            self.goal_interpreter = GoalInterpreter()
            
            # Initialize task compiler
            self.task_compiler = TaskCompiler()
            
            # Initialize skill registry
            self.skill_registry = SkillRegistry()
            
            # Initialize skills
            await self._initialize_skills()
            
            # Initialize task compiler
            self.task_compiler = TaskCompiler()
            
            # Initialize engines
            from .observation import ObservationEngine
            from .verification import VerificationEngine
            from .recovery import RecoveryEngine
            from .memory import get_memory
            
            self.observation_engine = ObservationEngine()
            self.verification_engine = VerificationEngine()
            self.recovery_engine = RecoveryEngine()
            self.memory = get_memory()
            self.task_state_manager = TaskStateManager()
            
            # Initialize agent loop
            self.agent_loop = AgentLoop(self)
            
            # Register skills
            await self._register_skills()
            
            logger.info("RYZEN agent initialized successfully")
            return True
            
        except Exception as e:
            logger.error(f"Failed to initialize RYZEN: {e}")
            return False
    
    async def _register_skills(self):
        """Register all skills"""
        from .skills.browser import BrowserSkill
        from .skills.computer import ComputerSkill
        from .skills.ride import RideSkill
        from .skills.coding import CodingSkill
        from .skills.research import ResearchSkill
        from .skills.terminal import TerminalSkill
        from .skills.files import FilesSkill
        from .skills.email import EmailSkill
        from .skills.calendar import CalendarSkill
        from .skills.documents import DocumentsSkill
        from .skills.terminal import TerminalSkill
        
        # Register all skills
        skills = [
            BrowserSkill(),
            ComputerSkill(),
            RideSkill(),
            CodingSkill(),
            ResearchSkill(),
            TerminalSkill(),
            FilesSkill(),
        ]
        
        for skill in skills:
            await skill.initialize({})
            skill_registry.register(skill)
    
    async def run(self, goal: str, context: Dict = None, 
                  max_steps: int = 50) -> Dict:
        """
        Execute a high-level goal
        
        Args:
            goal: Natural language goal description
            context: Optional context (project_root, user preferences, etc.)
            max_steps: Maximum number of steps to execute
            
        Returns:
            Dict with execution results
        """
        self.state = "understanding"
        
        # 1. UNDERSTAND - Interpret the goal
        self.state = "understanding"
        logger.info(f"Understanding goal: {goal}")
        
        interpretation = self.goal_interpreter.interpret(goal, context or {})
        logger.info(f"Goal interpreted: {interpretation.goal.goal_type.value}")
        
        # 2. PLAN - Compile task graph
        self.state = "planning"
        logger.info("Planning task execution...")
        
        task_graph = self.task_compiler.compile(goal_interpretation)
        self.task_graph = task_graph
        self.total_steps = len(task_graph.nodes)
        
        logger.info(f"Task graph compiled with {len(task_graph.nodes)} nodes")
        
        # 3. EXECUTE - Run the task graph
        self.state = "executing"
        self.current_task_id = str(uuid.uuid4())[:8]
        
        # Execute with agent loop
        result = await self.agent_loop.execute(task_graph, context or {})
        
        return {
            "success": True,
            "result": result,
            "steps_executed": self.current_step
        }
    
    async def execute_goal(self, goal: str, context: Dict = None, 
                          max_steps: int = 50) -> Dict:
        """
        Execute a high-level goal
        
        This is the main entry point for executing goals.
        """
        self.state = "understanding"
        
        # 1. UNDERSTAND
        interpretation = self.goal_interpreter.interpret(goal, context or {})
        
        # 2. PLAN
        task_graph = self.task_compiler.compile(goal_interpretation)
        
        # 3. EXECUTE
        self.task_graph = task_graph
        self.current_task_id = str(uuid.uuid4())[:8]
        
        # Execute with agent loop
        result = await self.agent_loop.execute(task_graph, context or {})
        
        return {
            "success": True,
            "result": result,
            "steps_executed": self.current_step
        }
    
    async def execute_goal(self, goal: str, context: Dict = None, 
                          max_steps: int = 50) -> Dict:
        """Execute a high-level goal"""
        self.state = "understanding"
        
        # 1. UNDERSTAND
        interpretation = self.goal_interpreter.interpret(goal, context or {})
        
        # 2. PLAN
        task_graph = self.task_compiler.compile(goal_interpretation)
        
        # 3. EXECUTE
        self.state = "executing"
        self.task_graph = task_graph
        self.current_task_id = str(uuid.uuid4())[:8]
        
        # Execute with agent loop
        result = await self.agent_loop.execute(task_graph, context or {})
        
        return {
            "success": True,
            "result": result,
            "steps_executed": self.current_step
        }
    
    async def run_task(self, task_graph: "TaskGraph", context: Dict = None) -> Dict:
        """Execute a task graph"""
        return await self.agent_loop.execute(task_graph, context)
    
    def get_state(self) -> Dict:
        """Get current agent state"""
        return {
            "state": self.state,
            "current_task": self.current_task,
            "current_task_id": self.current_task_id,
            "current_step": self.current_step,
            "total_steps": self.total_steps,
            "task_graph_size": len(self.task_graph.nodes) if self.task_graph else 0
        }
    
    def get_skills(self) -> List[str]:
        return list(self.skill_registry._skills.keys()) if self.skill_registry else []
    
    async def shutdown(self):
        """Gracefully shutdown"""
        logger.info("Shutting down RYZEN agent")
        # Unload model
        if self.core:
            self.core.unload_model()
        self.state = "shutdown"
        logger.info("RYZEN agent shutdown complete")


# Convenience function to create and initialize RYZEN agent
async def create_ryzen_agent(config: Dict = None, 
                            model_path: str = "",
                            use_speculative: bool = True) -> RyzenAgent:
    """Create and initialize a RYZEN agent"""
    agent = RyzenAgent(config=config, model_path=model_path, use_speculative=True)
    await agent.initialize()
    return agent


if __name__ == "__main__":
    import asyncio
    
    async def test():
        agent = await create_ryzen_agent()
        
        # Test goal
        result = await agent.execute_goal(
            "Create a simple React button component",
            context={"project_type": "react"}
        )
        print(f"Result: {result}")
    
    asyncio.run(test())