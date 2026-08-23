import sys
with open(r'C:\Users\Visha\ride\model\benchmark_runner.py', 'rb') as f:
    content = f.read()
try:
    compile(content, 'benchmark_runner.py', 'exec')
    print('Compile OK')
except SyntaxError as e:
    print(f'SyntaxError: {e}')
    print(f'Line: {e.lineno}, offset: {e.offset}')