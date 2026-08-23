with open(r'C:\Users\Visha\ride\model\benchmark_runner.py', 'rb') as f:
    content = f.read()
lines = content.split(b'\n')
for i in range(505, 520):
    if i < len(lines):
        line = lines[i]
        spaces = len(line) - len(line.lstrip(b' '))
        print(f'{i+1}: spaces={spaces}, repr={repr(lines[i])}')