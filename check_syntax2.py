import sys

with open(r'C:\Users\Visha\ride\model\benchmark_runner.py', 'r', encoding='utf-8') as f:
    source = f.read()

try:
    compile(source, 'benchmark_runner.py', 'exec')
    print('OK')
except SyntaxError as e:
    print(f'SyntaxError: {e}')
    print(f'Line: {e.lineno}, offset: {e.offset}')
    lines = source.split('\n')
    for i in range(max(0, e.lineno-5), min(len(source.split('\n')), e.lineno+5)):
        print(f'{i+1}: {repr(lines[i])}')