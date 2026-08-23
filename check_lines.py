with open(r'C:\Users\Visha\ride\model\benchmark_runner.py', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for i in range(505, 520):
    if i < len(lines):
        line = lines[i]
        print(f'{i+1}: {repr(lines[i])}')