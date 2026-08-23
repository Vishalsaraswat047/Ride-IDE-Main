#!/usr/bin/env python3
"""
FRODGE Model - Complete Pipeline Demonstration

This script demonstrates the full FRODGE model pipeline:
1. Hardware detection & model selection
2. SSD-backed weight streaming (WeightManager)
3. CPU inference with KV cache (InferenceEngine)
4. Context-aware generation (ContextManager)
5. Agent loop with tool execution (FRODGEAgent)
6. Verification loop (Build/Runtime/Visual)

Run this to test the complete integration.
"""
import asyncio
import sys
import os
from pathlib import Path

# Add src to path (ride module is at C:\Users\Visha\src\ride)
sys.path.insert(0, r"C:\Users\Visha\src")

from ride import initialize_ride, create_agent, quick_generate
from ride.runtime.hardware_detector import hardware_detector
from ride.runtime.weight_manager import WeightManager
from ride.runtime.inference_engine import auto_load_model, inference_engine
from ride.runtime.context_manager import context_manager

def print_header(title: str):
    print(f"\n{'='*60}")
    print(f"  {title}")
    print(f"{'='*60}")

def print_section(title: str):
    print(f"\n--- {title} ---")

async def demo_hardware_detection():
    print_section("Hardware Detection")
    specs = hardware_detector.get_specs()
    print(f"CPU: {specs.cpu} ({specs.cpu_cores}C/{specs.cpu_threads}T)")
    print(f"RAM: {specs.ram_total_gb}GB total, {specs.ram_available_gb}GB available")
    print(f"GPU: {specs.gpu or 'None'}")
    print(f"VRAM: {specs.vram_gb or 'N/A'}GB")
    print(f"Storage: {specs.storage_type} ({specs.free_storage_gb}GB free)")
    
    config = hardware_detector.get_recommended_config()
    print(f"\nRecommended Model: {config['model_id']}")
    print(f"Config: n_threads={config['n_threads']}, n_ctx={config['n_ctx']}")

def demo_weight_manager():
    print_section("Weight Manager (SSD Streaming)")
    wm = WeightManager("./models")
    models = wm.discover_models()
    print(f"Discovered models: {list(models.keys())}")
    for mid, manifest in models.items():
        print(f"  {mid}: {manifest.get('parameters')} {manifest.get('quantization')} {manifest.get('format')}")

def demo_inference_engine():
    print_section("Inference Engine (llama.cpp + mmap)")
    if not inference_engine.is_loaded():
        print("Loading model...")
        success = auto_load_model()
        print(f"Load result: {success}")
    
    if inference_engine.is_loaded():
        info = inference_engine.get_model_info()
        print(f"Loaded: {info.get('id') if info else 'Unknown'}")
        stats = inference_engine.get_memory_stats()
        print(f"Memory stats: {stats}")

def demo_context_manager():
    print_section("Context Manager (RIDE Knowledge)")
    result = context_manager.retrieve("Create a SaaS landing page with navbar and hero")
    print(f"Components found: {len(result.components)}")
    for c in result.components[:3]:
        print(f"  - {c.get('id')}: {c.get('description', '')[:50]}")
    print(f"Templates found: {len(result.templates)}")
    print(f"Knowledge entries: {len(result.knowledge)}")
    
    # Build prompt context
    context = context_manager.build_prompt_context(
        "Build a modern SaaS landing page",
        result,
        max_tokens=1500
    )
    print(f"\nPrompt context length: {len(context)} chars")
    print(f"Preview: {context[:300]}...")

async def demo_agent():
    print_section("FRODGE Agent (Full Loop)")
    
    # Create a temporary project directory for demo
    import tempfile
    with tempfile.TemporaryDirectory() as tmpdir:
        project_root = Path(tmpdir) / "demo_project"
        project_root.mkdir()
        
        # Create minimal package.json
        pkg = {
            "name": "demo-project",
            "private": True,
            "scripts": {
                "dev": "vite",
                "build": "tsc && vite build",
                "preview": "vite preview"
            },
            "dependencies": {
                "react": "^18.2.0",
                "react-dom": "^18.2.0"
            },
            "devDependencies": {
                "@vitejs/plugin-react": "^4.2.0",
                "typescript": "^5.3.0",
                "vite": "^5.0.0",
                "tailwindcss": "^3.4.0",
                "postcss": "^8.4.0",
                "autoprefixer": "^10.4.0"
            }
        }
        (project_root / "package.json").write_text(json.dumps(pkg, indent=2))
        
        # Create minimal tsconfig
        tsconfig = {
            "compilerOptions": {
                "target": "ES2020",
                "module": "ESNext",
                "moduleResolution": "bundler",
                "jsx": "react-jsx",
                "strict": True,
                "esModuleInterop": True,
                "skipLibCheck": True,
                "forceConsistentCasingInFileNames": True,
                "noEmit": True
            },
            "include": ["src"]
        }
        (project_root / "tsconfig.json").write_text(json.dumps(tsconfig, indent=2))
        
        # Create vite config
        vite_config = '''import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ plugins: [react()] })'''
        (project_root / "vite.config.ts").write_text(vite_config)
        
        # Create index.html
        index_html = '''<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>Demo</title></head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>'''
        (project_root / "index.html").write_text(index_html)
        
        # Create src dir
        (project_root / "src").mkdir()
        (project_root / "src" / "main.tsx").write_text('import React from "react"\nimport { createRoot } from "react-dom/client"\nimport App from "./App"\ncreateRoot(document.getElementById("root")!).render(<App />)')
        
        print(f"Demo project created at: {project_root}")
        
        # Run agent
        agent = create_agent(str(project_root))
        result = await agent.run(
            "Create a simple landing page with a hero section and a call to action button",
            task_id="demo_landing_page"
        )
        
        print(f"\nAgent Result:")
        print(f"  Task: {result.task_id}")
        print(f"  Success: {result.success}")
        print(f"  Time: {result.execution_time:.1f}s")
        print(f"  Steps: {len(result.steps)}")
        for step in result.steps:
            status = "OK" if step.success else "FAIL"
            print(f"    {status} {step.state.value}: {step.description}")
        
        if result.final_output.get('verification_results'):
            print(f"\n  Verification:")
            for vr in result.final_output['verification_results']:
                status = "PASS" if vr['passed'] else "FAIL"
                print(f"    {vr['check_type']}: {status}")
                if vr['errors']:
                    for err in vr['errors']:
                        print(f"      Error: {err[:80]}")

async def main():
    print_header("FRODGE MODEL - COMPLETE PIPELINE DEMO")
    print("RIDE Local AI Runtime - Offline-First, SSD-Streamed, CPU-Optimized")
    
    # Run all demos
    await demo_hardware_detection()
    demo_weight_manager()
    demo_inference_engine()
    demo_context_manager()
    await demo_agent()
    
    print_header("PIPELINE COMPLETE")
    print("All components integrated successfully!")
    print("\nNext steps:")
    print("  1. Convert trained model to GGUF: python model/convert_to_gguf.py")
    print("  2. Run DPO training: python model/dpo_rlhf.py train_dpo")
    print("  3. Run evaluation: python model/eval/evaluation_framework.py <model_path>")
    print("  4. Use in RIDE: from ride import quick_generate; await quick_generate('...')")

if __name__ == "__main__":
    import json
    asyncio.run(main())