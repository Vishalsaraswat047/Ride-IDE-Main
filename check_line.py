with open(r'C:\Users\Visha\ride\model\benchmark_runner.py', 'rb') as f:
    content = f.read()
lines = content.split(b'\n')
line340 = lines[339]
print(repr(line340))
print(line340.endswith(b'"""'))