"""
RYZEN Task Compiler
====================
Compiles natural language goals into executable task graphs.
"""
from dataclasses import dataclass, field
from typing import List, Dict, Any, Optional, Callable, Set
from enum import Enum
from dataclasses import dataclass, field
from typing import List, Dict, Any, Optional, Callable, Set
from enum import Enum
import uuid
import json


class TaskType(Enum):
    """Types of tasks in the task graph"""
    SEQUENTIAL = "sequential"
    PARALLEL = "parallel"
    CONDITIONAL = "conditional"
    LOOP = "loop"
    HUMAN_APPROVAL = "human_approval"
    PARALLEL_GROUP = "parallel_group"


class NodeStatus(Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    SKIPPED = "skipped"
    WAITING = "waiting"


@dataclass
class TaskNode:
    """A node in the task graph"""
    id: str = None
    name: str = ""
    description: str = ""
    tool: str = ""
    parameters: Dict[str, Any] = None
    dependencies: List[str] = None  # Node IDs this depends on
    expected_output: str = ""
    validation: Optional[Callable] = None
    fallback: Optional[str] = None  # Fallback node ID
    timeout: int = 300  # seconds
    retry_count: int = 3
    status: str = "pending"
    result: Any = None
    error: str = ""
    metadata: Dict = None
    
    def __post_init__(self):
        if self.id is None:
            self.id = str(uuid.uuid4())[:8]
        if self.parameters is None:
            self.parameters = {}
        if self.dependencies is None:
            self.dependencies = []
        if self.metadata is None:
            self.metadata = {}
        if self.status is None:
            self.status = "pending"


@dataclass
class TaskGraph:
    """Executable task graph"""
    nodes: Dict[str, TaskNode] = field(default_factory=dict)
    edges: List[tuple] = field(default_factory=list)  # (from_id, to_id)
    entry_points: List[str] = field(default_factory=list)
    metadata: Dict = None
    
    def __post_init__(self):
        if self.metadata is None:
            self.metadata = {}
    
    def add_node(self, node: TaskNode) -> str:
        """Add a node to the graph"""
        self.nodes[node.id] = node
        return node.id
    
    def add_edge(self, from_id: str, to_id: str):
        """Add dependency edge"""
        if from_id not in self.nodes or to_id not in self.nodes:
            raise ValueError(f"Node {from_id} or {to_id} not found")
        self.edges.append((from_id, to_id))
        self.nodes[to_id].dependencies.append(from_id)
    
    def get_ready_nodes(self, completed: Set[str]) -> List[str]:
        """Get nodes ready to execute (all dependencies completed)"""
        ready = []
        for node_id, node in self.nodes.items():
            if node.status != "pending":
                continue
            if all(dep in completed for dep in node.dependencies):
                ready.append(node_id)
        return sorted(ready)
    
    def is_complete(self) -> bool:
        return all(n.status == "completed" for n in self.nodes.values())
    
    def get_execution_order(self) -> List[List[str]]:
        """Get topological execution order (levels of parallelism)"""
        # Kahn's algorithm for topological sorting with levels
        in_degree = {nid: len(n.dependencies) for nid, n in self.nodes.items()}
        queue = [nid for nid, deg in in_degree.items() if deg == 0]
        levels = []
        
        while queue:
            level = []
            for _ in range(len(queue)):
                node_id = queue.pop(0)
                level.append(node_id)
                # Reduce in-degree of neighbors
                for _, to_id in self.edges:
                    if self.nodes[to_id].dependencies and node_id in self.nodes[to_id].dependencies:
                        in_degree[to_id] -= 1
                        if in_degree[to_id] == 0:
                            queue.append(to_id)
            levels.append(level)
        
        return levels


class TaskCompiler:
    """Compiles natural language goals into executable task graphs"""
    
    def __init__(self, goal_interpreter=None, skill_registry=None):
        self.goal_interpreter = goal_interpreter
        self.skill_registry = skill_registry
        
        # Built-in task templates for common patterns
        self.templates = {
            "web_research": self._template_web_research,
            "code_generation": self._template_code_generation,
            "file_operation": self._template_file_operation,
            "browser_task": self._template_browser_task,
            "email_workflow": self._template_email,
            "data_processing": self._template_data_processing,
        }
    
    def compile(self, goal_interpretation) -> "TaskGraph":
        """Compile goal interpretation into executable task graph"""
        goal = goal_interpretation.goal
        
        # Try template first
        template = self.templates.get(goal.goal_type.value)
        if template:
            graph = template(goal_interpretation)
            if graph:
                return graph
        
        # Fallback: generic compilation using LLM
        return self._compile_generic(goal_interpretation)
    
    def _template_web_research(self, interpretation) -> "TaskGraph":
        """Template for web research tasks"""
        graph = TaskGraph()
        
        # Define nodes
        search = TaskNode(
            id="search",
            name="Search Web",
            tool="browser.search",
            parameters={"query": "{goal.entities.get('query', goal.intent)}"},
            expected_output="Search results with URLs and snippets"
        )
        
        extract = TaskNode(
            id="extract",
            name="Extract Content",
            tool="browser.extract",
            parameters={"urls": "{search.result.urls}", "selectors": ["article", "main", ".content"]},
            dependencies=["search"],
            expected_output="Extracted content from pages"
        )
        
        analyze = TaskNode(
            id="analyze",
            name="Analyze Results",
            tool="llm.analyze",
            parameters={"content": "{extract.result}", "task": "summarize and compare"},
            dependencies=["extract"],
            expected_output="Structured analysis report"
        )
        
        report = TaskNode(
            id="report",
            name="Generate Report",
            tool="file.write",
            parameters={"path": "research_report.md", "content": "{analyze.result}"},
            dependencies=["analyze"],
            expected_output="Research report saved"
        )
        
        graph.add_node(search)
        graph.add_node(extract)
        graph.add_node(analyze)
        graph.add_node(report)
        
        graph.add_edge("search", "extract")
        graph.add_edge("extract", "analyze")
        graph.add_edge("analyze", "report")
        
        graph.entry_points = ["search"]
        return graph
    
    def _template_code_generation(self, interpretation):
        graph = TaskGraph()
        
        plan = TaskNode(
            id="plan",
            name="Plan Implementation",
            tool="llm.plan",
            parameters={"requirements": "{goal.intent}", "context": "{goal.entities}"},
            expected_output="Implementation plan"
        )
        
        code = TaskNode(
            id="generate",
            name="Generate Code",
            tool="llm.code",
            parameters={"plan": "{plan.result}", "language": "{goal.entities.get('language', 'python')}"},
            dependencies=["plan"],
            expected_output="Generated code files"
        )
        
        test = TaskNode(
            id="test",
            name="Write Tests",
            tool="llm.test",
            parameters={"code": "{generate.result}"},
            dependencies=["generate"],
            expected_output="Test files"
        )
        
        validate = TaskNode(
            id="validate",
            name="Validate",
            tool="run_test",
            parameters={"path": "{generate.result.path}"},
            dependencies=["test"],
            expected_output="Test results"
        )
        
        graph.add_node(plan)
        graph.add_node(code)
        graph.add_node(test)
        graph.add_node(validate)
        
        graph.add_edge("plan", "generate")
        graph.add_edge("generate", "test")
        graph.add_edge("test", "validate")
        graph.entry_points = ["plan"]
        
        return graph
    
    def _template_file_operation(self, interpretation):
        graph = TaskGraph()
        
        op = TaskNode(
            id="operate",
            name="File Operation",
            tool="files.operate",
            parameters={"operation": "{goal.entities.operation}", "path": "{goal.entities.path}"},
            expected_output="File operation result"
        )
        
        verify = TaskNode(
            id="verify",
            name="Verify Operation",
            tool="files.verify",
            parameters={"path": "{goal.entities.path}"},
            dependencies=["operate"],
            expected_output="Verification result"
        )
        
        graph.add_node(op)
        graph.add_node(verify)
        graph.add_edge("operate", "verify")
        graph.entry_points = ["operate"]
        
        return graph
    
    def _template_browser_task(self, interpretation):
        graph = TaskGraph()
        
        navigate = TaskNode(
            id="navigate",
            name="Navigate",
            tool="browser.navigate",
            parameters={"url": "{goal.entities.url}"},
            expected_output="Page loaded"
        )
        
        interact = TaskNode(
            id="interact",
            name="Interact",
            tool="browser.interact",
            parameters={"action": "{goal.entities.action}", "selector": "{goal.entities.selector}"},
            dependencies=["navigate"],
            expected_output="Interaction result"
        )
        
        graph.add_node(navigate)
        graph.add_node(interact)
        graph.add_edge("navigate", "interact")
        graph.entry_points = ["navigate"]
        
        return graph
    
    def _template_email(self, interpretation):
        graph = TaskGraph()
        
        draft = TaskNode(
            id="draft",
            name="Draft Email",
            tool="email.draft",
            parameters={"to": "{goal.entities.to}", "subject": "{goal.entities.subject}", "body": "{goal.entities.body}"},
            expected_output="Draft email"
        )
        
        review = TaskNode(
            id="review",
            name="Review Draft",
            tool="human.review",
            parameters={"content": "{draft.result}"},
            dependencies=["draft"],
            expected_output="Reviewed email"
        )
        
        send = TaskNode(
            id="send",
            name="Send Email",
            tool="email.send",
            parameters={"draft": "{review.result}"},
            dependencies=["review"],
            expected_output="Email sent"
        )
        
        graph.add_node(draft)
        graph.add_node(review)
        graph.add_node(send)
        graph.add_edge("draft", "review")
        graph.add_edge("review", "send")
        graph.entry_points = ["draft"]
        
        return graph
    
    def _template_data_processing(self, interpretation):
        graph = TaskGraph()
        
        load = TaskNode(
            id="load",
            name="Load Data",
            tool="data.load",
            parameters={"source": "{goal.entities.source}", "format": "{goal.entities.format}"},
            expected_output="Loaded dataframe"
        )
        
        transform = TaskNode(
            id="transform",
            name="Transform Data",
            tool="data.transform",
            parameters={"operations": "{goal.entities.operations}"},
            dependencies=["load"],
            expected_output="Transformed data"
        )
        
        save = TaskNode(
            id="save",
            name="Save Output",
            tool="data.save",
            parameters={"data": "{transform.result}", "destination": "{goal.entities.output}"},
            dependencies=["transform"],
            expected_output="Saved file"
        )
        
        graph.add_node(load)
        graph.add_node(transform)
        graph.add_node(save)
        graph.add_edge("load", "transform")
        graph.add_edge("transform", "save")
        graph.entry_points = ["load"]
        
        return graph
    
    def _compile_generic(self, interpretation):
        """Generic fallback compilation using LLM"""
        # This would use an LLM to break down the task
        # For now, return a basic structure
        graph = TaskGraph()
        
        # Single node as fallback
        execute = TaskNode(
            id="execute",
            name="Execute Task",
            tool="agent.execute",
            parameters={"goal": "{goal.original_text}"},
            expected_output="Task completed"
        )
        
        graph.add_node(execute)
        graph.entry_points = ["execute"]
        return graph
    
    def compile(self, goal_interpretation) -> "TaskGraph":
        """Compile goal into executable task graph"""
        goal = goal_interpretation.goal
        
        # Try template first
        template = self.templates.get(goal.goal_type.value)
        if template:
            graph = template(goal_interpretation)
            if graph:
                return graph
        
        # Fallback
        return self._compile_generic(goal_interpretation)
    
    def add_template(self, name: str, template_func: Callable):
        """Add custom template"""
        self.templates[name] = template_func