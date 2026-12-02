@echo off
echo Starting DARK TUNNEL (G0247) local server on port 8080...
echo.
echo Play on this PC: http://localhost:8080
echo Play on Android Chrome (same Wi-Fi): http://YOUR_PC_IP:8080
echo (Tip: In Android Chrome menu, tap "Add to Home screen" for fullscreen app mode!)
echo.
python -m http.server 8080 --bind 0.0.0.0
