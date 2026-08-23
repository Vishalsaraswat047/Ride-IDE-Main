"""
RYZEN Skills Registry
======================
"""
from .registry import SkillRegistry, Skill, BaseSkill
from .browser import BrowserSkill
from .computer import ComputerSkill
from .ride import RideSkill
from .coding import CodingSkill
from .research import ResearchSkill
from .terminal import TerminalSkill
from .files import FilesSkill
from .email import EmailSkill
from .calendar import CalendarSkill
from .documents import DocumentsSkill

__all__ = [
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
    "EmailSkill",
    "CalendarSkill",
    "DocumentsSkill",
]

# Global registry instance
skill_registry = SkillRegistry()