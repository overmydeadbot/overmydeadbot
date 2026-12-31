# Runs a full-screen terminal app with no terminal: python3 -I terminal.py <command...>
# What the app draws comes out here, and what you write here goes to the app as keys. When you stop writing, it's closed.
import fcntl, os, pty, select, signal, struct, sys, termios, time

pid, app = pty.fork()
if pid == 0:
    time.sleep(0.2)  # until the size below is set
    os.execvp(sys.argv[1], sys.argv[1:])
fcntl.ioctl(app, termios.TIOCSWINSZ, struct.pack("HHHH", 36, 110, 0, 0))
while True:
    ready, _, _ = select.select([app, 0], [], [])
    try:
        if app in ready:
            drawn = os.read(app, 65536)
            if not drawn:
                break
            if b"\x1b[6n" in drawn:  # "where's the cursor?" It waits for an answer.
                os.write(app, b"\x1b[1;1R")
            os.write(1, drawn)
        if 0 in ready:
            keys = os.read(0, 1024)
            if not keys:
                break
            os.write(app, keys)
    except OSError:
        break
for stop in (signal.SIGTERM, signal.SIGKILL):
    try:
        os.kill(pid, stop)
        for _ in range(10):
            if os.waitpid(pid, os.WNOHANG)[0]:
                sys.exit(0)
            time.sleep(0.1)
    except (ProcessLookupError, ChildProcessError):
        break
