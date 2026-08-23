"""
RYZEN Core - Neural Core and Configuration
"""
from dataclasses import dataclass, field
from typing import Optional, List, Dict, Any
from enum import Enum
import torch
import logging

logger = logging.getLogger(__name__)


class DeviceType(Enum):
    CPU = "cpu"
    CUDA = "cuda"
    MPS = "mps"


class QuantizationType(Enum):
    NONE = "none"
    INT8 = "int8"
    INT4 = "int4"
    FP16 = "fp16"
    BF16 = "bf16"


@dataclass
class RyzenConfig:
    """Configuration for RYZEN neural core"""
    model_path: str = ""
    device: DeviceType = DeviceType.CPU
    quantization: QuantizationType = QuantizationType.INT4
    max_context_length: int = 4096
    max_new_tokens: int = 2048
    temperature: float = 0.7
    top_p: float = 0.9
    top_k: int = 50
    repetition_penalty: float = 1.1
    use_speculative: bool = True
    draft_model_path: str = ""
    num_threads: int = 4
    use_mmap: bool = True
    low_vram: bool = False
    
    # MoE settings
    num_experts: int = 4
    expert_names: List[str] = field(default_factory=lambda: ["coding", "ui", "debugging", "agent"])
    top_k: int = 2
    router_jitter_noise: float = 0.01
    expert_capacity_factor: float = 1.25
    shared_expert: bool = True
    
    # CPU optimization
    use_mmap: bool = True
    use_quantized_kv: bool = True
    kv_cache_bits: int = 4
    
    # Thermal management
    thermal_limit_celsius: float = 80.0
    throttle_at_temp: float = 75.0
    
    def __post_init__(self):
        if isinstance(self.device, str):
            self.device = DeviceType(self.device)
        if isinstance(self.quantization, str):
            self.quantization = QuantizationType(self.quantization)


class RyzenConfig:
    """Runtime configuration for RYZEN"""
    pass


class RyzenCore:
    """RYZEN Neural Core - handles reasoning, planning, and decision making"""
    
    def __init__(self, config: RyzenConfig):
        self.config = config
        self.model = None
        self.tokenizer = None
        self.device = config.device
        self._loaded = False
    
    def load_model(self, model_path: str = None):
        """Load the FROGDE/RYZEN model"""
        path = model_path or self.config.model_path
        if not path:
            raise ValueError("No model path specified")
        
        from transformers import AutoModelForCausalLM, AutoTokenizer
        
        self.tokenizer = AutoTokenizer.from_pretrained(
            self.config.draft_model_path if self.config.use_speculative else path,
            trust_remote_code=True,
            local_files_only=True
        )
        
        if self.tokenizer.pad_token is None:
            self.tokenizer.pad_token = self.tokenizer.eos_token
        
        # Load with quantization
        if self.config.quantization != QuantizationType.NONE:
            from transformers import BitsAndBytesConfig
            quantization_config = BitsAndBytesConfig(
                load_in_4bit=(self.config.quantization == QuantizationType.INT4),
                load_in_8bit=(self.config.quantization == QuantizationType.INT8),
                bnb_4bit_compute_dtype=torch.float16,
                bnb_4bit_quant_type="nf4",
                bnb_4bit_use_double_quant=True,
            )
            self.model = AutoModelForCausalLM.from_pretrained(
                path,
                quantization_config=quantization_config,
                device_map="auto" if self.device != "cpu" else None,
                torch_dtype=torch.float16,
                trust_remote_code=True,
                low_cpu_mem_usage=True,
            )
        else:
            self.model = AutoModelForCausalLM.from_pretrained(
                path,
                torch_dtype=torch.float16 if self.device != "cpu" else torch.float32,
                device_map="auto" if self.device != "cpu" else None,
                trust_remote_code=True,
                low_cpu_mem_usage=True,
            )
        
        self.model.eval()
        self._loaded = True
        logger.info(f"Model loaded on {self.device}")
    
    def generate(self, prompt: str, **kwargs) -> str:
        """Generate text from prompt"""
        if not self._loaded:
            raise RuntimeError("Model not loaded. Call load_model() first.")
        
        inputs = self.tokenizer(prompt, return_tensors="pt").to(self.device)
        
        with torch.no_grad():
            outputs = self.model.generate(
                **inputs,
                max_new_tokens=kwargs.get("max_new_tokens", self.config.max_new_tokens),
                temperature=kwargs.get("temperature", self.config.temperature),
                top_p=kwargs.get("top_p", self.config.top_p),
                top_k=kwargs.get("top_k", self.config.top_k),
                do_sample=kwargs.get("do_sample", True),
                pad_token_id=self.tokenizer.pad_token_id,
                eos_token_id=self.tokenizer.eos_token_id,
                use_cache=True,
            )
        
        generated = self.tokenizer.decode(outputs[0], skip_special_tokens=True)
        response = generated_text[len(prompt):] if generated_text.startswith(prompt) else generated_text
        return response
    
    def unload(self):
        """Unload model from memory"""
        if self.model:
            del self.model
            self.model = None
        if self.tokenizer:
            del self.tokenizer
            self.tokenizer = None
        torch.cuda.empty_cache()
        self._loaded = False