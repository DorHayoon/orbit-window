// Compile with .NET Framework 4.x csc.exe. Never requests elevation or binds a LAN address.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Windows.Forms;

internal static class OrbitWindow
{
    private const int PreferredPort = 42731;
    private static readonly string Root = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app"));
    private static readonly Semaphore Slots = new Semaphore(40, 40);
    private static readonly Stopwatch Clock = Stopwatch.StartNew();
    private static readonly Dictionary<string, object> Sessions = new Dictionary<string, object>();
    private static string Authority;
    private static long IdleDeadline;

    private const string Policy =
        "X-Content-Type-Options: nosniff\r\n" +
        "X-Frame-Options: DENY\r\n" +
        "Permissions-Policy: camera=(self), microphone=(), geolocation=()\r\n" +
        "Cross-Origin-Opener-Policy: same-origin\r\n" +
        "Cross-Origin-Embedder-Policy: require-corp\r\n" +
        "Cross-Origin-Resource-Policy: same-origin\r\n" +
        "Referrer-Policy: no-referrer\r\n" +
        "Content-Security-Policy: default-src 'self' blob: data:; connect-src 'self' blob: data:; " +
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src 'self' blob:; " +
        "style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'none'\r\n";

    [STAThread]
    private static int Main(string[] args)
    {
        bool serveOnly = args.Length > 0 && args[0] == "--serve-only";
        TcpListener listener = null;
        try
        {
            if (!File.Exists(Path.Combine(Root, "index.html")) || !File.Exists(Path.Combine(Root, "orbit-host.js")))
                throw new FileNotFoundException("Keep Orbit Window.exe next to the complete app folder. If this is a ZIP file, extract it first.");
            string browser = serveOnly ? null : FindBrowser();
            int port = PreferredPort;
            if (serveOnly && args.Length == 2) port = Int32.Parse(args[1], CultureInfo.InvariantCulture);
            try { listener = Bind(port); }
            catch (SocketException)
            {
                if (serveOnly) throw;
                // A second window gets a separate listener if the preferred port is already in use.
                listener = Bind(0);
            }
            Authority = "127.0.0.1:" + ((IPEndPoint)listener.LocalEndpoint).Port;
            IdleDeadline = Clock.ElapsedMilliseconds + 120000;
            if (!serveOnly)
            {
                ProcessStartInfo launch = new ProcessStartInfo(browser, "--start-maximized --app=http://" + Authority + "/");
                launch.UseShellExecute = false;
                using (Process.Start(launch)) { }
            }

            using (new System.Threading.Timer(delegate {
                lock (Sessions)
                {
                    if (Sessions.Count == 0 && Clock.ElapsedMilliseconds >= IdleDeadline)
                        listener.Stop();
                }
            }, null, 500, 500))
            {
                while (true)
                {
                    TcpClient client;
                    try { client = listener.AcceptTcpClient(); }
                    catch (SocketException) { break; }
                    catch (ObjectDisposedException) { break; }
                    if (!Slots.WaitOne(0)) { client.Close(); continue; }
                    ThreadPool.QueueUserWorkItem(Serve, client);
                }
            }
            return 0;
        }
        catch (Exception err)
        {
            if (!serveOnly) MessageBox.Show(err.Message, "Orbit Window", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
        finally { if (listener != null) listener.Stop(); }
    }

    private static TcpListener Bind(int port)
    {
        TcpListener listener = new TcpListener(IPAddress.Loopback, port);
        listener.ExclusiveAddressUse = true;
        try { listener.Start(64); return listener; }
        catch { listener.Stop(); throw; }
    }

    private static string FindBrowser()
    {
        string[] bases = { Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData) };
        foreach (string app in new[] { @"Google\Chrome\Application\chrome.exe", @"Microsoft\Edge\Application\msedge.exe" })
            foreach (string folder in bases)
                if (!String.IsNullOrEmpty(folder) && File.Exists(Path.Combine(folder, app))) return Path.Combine(folder, app);
        throw new FileNotFoundException("Orbit Window requires Google Chrome or Microsoft Edge.");
    }

    private static void Serve(object state)
    {
        try
        {
            using (TcpClient client = (TcpClient)state)
            {
                client.NoDelay = true;
                client.SendTimeout = 10000;
                client.ReceiveTimeout = 5000;
                using (NetworkStream output = client.GetStream())
                {
                    string[] request = Headers(output);
                    if (request == null) return;
                    string[] line = request[0].Split(' ');
                    if (line.Length != 3 || !line[1].StartsWith("/") || !line[2].StartsWith("HTTP/1."))
                        { Empty(output, "400 Bad Request"); return; }
                    var fields = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                    for (int i = 1; i < request.Length; ++i)
                    {
                        int p = request[i].IndexOf(':');
                        if (p <= 0) continue;
                        fields[request[i].Substring(0, p).Trim()] = request[i].Substring(p + 1).Trim();
                    }
                    string host, origin, site;
                    if (!fields.TryGetValue("Host", out host) || host != Authority ||
                        (fields.TryGetValue("Origin", out origin) && origin != "http://" + Authority) ||
                        (fields.TryGetValue("Sec-Fetch-Site", out site) && site != "none" && site != "same-origin"))
                        { Empty(output, "403 Forbidden"); return; }

                    string[] url = line[1].Split(new[] { '?' }, 2);
                    if (url[0] == "/__orbit/ping" || url[0] == "/__orbit/close")
                    {
                        Guid id;
                        if (url.Length != 2 || !Guid.TryParseExact(url[1], "N", out id))
                            { Empty(output, "400 Bad Request"); return; }
                        if (url[0] == "/__orbit/ping" && line[0] == "GET")
                            Heartbeat(id.ToString("N"), client.Client, output);
                        else if (url[0] == "/__orbit/close" && line[0] == "POST")
                            { Leave(id.ToString("N"), null); Empty(output, "204 No Content"); }
                        else Empty(output, "405 Method Not Allowed");
                        return;
                    }
                    if (line[0] != "HEAD" && line[0] != "GET")
                        { Empty(output, "405 Method Not Allowed"); return; }
                    string path = Resolve(url[0]);
                    if (path == null) { Empty(output, url[0] == "/favicon.ico" ? "204 No Content" : "404 Not Found"); return; }
                    string range;
                    fields.TryGetValue("Range", out range);
                    StaticFile(output, path, line[0] == "HEAD", range);
                }
            }
        }
        // A canceled fetch, socket timeout, or invalid path affects only this connection.
        catch (IOException) { }
        catch (SocketException) { }
        catch (UnauthorizedAccessException) { }
        catch (ArgumentException) { }
        catch (NotSupportedException) { }
        catch (UriFormatException) { }
        catch (ObjectDisposedException) { }
        finally { Slots.Release(); }
    }

    private static string[] Headers(Stream input)
    {
        byte[] buffer = new byte[16384];
        int length = 0;
        long expires = Clock.ElapsedMilliseconds + 5000;
        while (length < buffer.Length && Clock.ElapsedMilliseconds < expires)
        {
            int count = input.Read(buffer, length, buffer.Length - length);
            if (count == 0) return null;
            int start = Math.Max(length, 3);
            length += count;
            for (int i = start; i < length; ++i)
                if (buffer[i - 3] == 13 && buffer[i - 2] == 10 && buffer[i - 1] == 13 && buffer[i] == 10)
                    return Encoding.ASCII.GetString(buffer, 0, i - 3).Split(new[] { "\r\n" }, StringSplitOptions.None);
        }
        return null;
    }

    private static string Resolve(string route)
    {
        string relative = Uri.UnescapeDataString(route.Substring(1));
        if (relative.Length == 0) relative = "index.html";
        string candidate = Root;
        if ((File.GetAttributes(Root) & FileAttributes.ReparsePoint) != 0) return null;
        foreach (string part in relative.Split('/'))
        {
            if (part.Length == 0 || part.StartsWith(".") || part.EndsWith(".") || part.EndsWith(" ") ||
                part.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0) return null;
            candidate = Path.Combine(candidate, part);
            if (!File.Exists(candidate) && !Directory.Exists(candidate)) return null;
            if ((File.GetAttributes(candidate) & FileAttributes.ReparsePoint) != 0) return null;
        }
        if (!Path.GetFullPath(candidate).StartsWith(Root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) return null;
        return File.Exists(candidate) ? candidate : null;
    }

    private static void StaticFile(NetworkStream output, string path, bool head, string range)
    {
        using (var file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 65536, FileOptions.SequentialScan))
        {
            long start = 0, end = file.Length - 1;
            string status = "200 OK", extra = "Accept-Ranges: bytes\r\n";
            if (!head && range != null && range.StartsWith("bytes=") && !range.Contains(","))
            {
                string[] pair = range.Substring(6).Split('-');
                if (pair.Length != 2 || (pair[0] == "" && pair[1] == "") ||
                    (pair[0] != "" && !Int64.TryParse(pair[0], NumberStyles.None, CultureInfo.InvariantCulture, out start)) ||
                    (pair[1] != "" && !Int64.TryParse(pair[1], NumberStyles.None, CultureInfo.InvariantCulture, out end)))
                    { Empty(output, "400 Bad Request"); return; }
                if (pair[0] == "") { start = Math.Max(0, file.Length - end); end = file.Length - 1; }
                end = Math.Min(end, file.Length - 1);
                if (start > end)
                    { Send(output, "416 Range Not Satisfiable", "text/plain", 0, "Content-Range: bytes */" + file.Length + "\r\n"); return; }
                status = "206 Partial Content";
                extra += "Content-Range: bytes " + start + "-" + end + "/" + file.Length + "\r\n";
            }
            long left = end - start + 1;
            Send(output, status, Mime(path), left, extra);
            if (head) return;
            file.Position = start;
            byte[] bytes = new byte[65536];
            while (left > 0)
            {
                int read = file.Read(bytes, 0, (int)Math.Min(left, bytes.Length));
                if (read == 0) break;
                output.Write(bytes, 0, read);
                left -= read;
            }
        }
    }

    // A held event stream survives timer throttling while the app is minimized.
    // An explicit pagehide, a broken connection, or a browser crash releases it.
    private static void Heartbeat(string id, Socket socket, NetworkStream output)
    {
        object token = new object();
        lock (Sessions) Sessions[id] = token;
        try
        {
            Send(output, "200 OK", "text/event-stream", -1, "");
            byte[] tick = Encoding.ASCII.GetBytes("retry: 1200\n: active\n\n");
            while (true)
            {
                lock (Sessions)
                {
                    object current;
                    if (!Sessions.TryGetValue(id, out current) || current != token) break;
                }
                output.Write(tick, 0, tick.Length);
                if (socket.Poll(1000000, SelectMode.SelectRead)) break;
            }
        }
        finally { Leave(id, token); }
    }

    private static void Leave(string id, object token)
    {
        lock (Sessions)
        {
            object current;
            if (Sessions.TryGetValue(id, out current) && (token == null || token == current))
            {
                Sessions.Remove(id);
                if (Sessions.Count == 0) IdleDeadline = Clock.ElapsedMilliseconds + 9000;
            }
        }
    }

    private static void Empty(Stream output, string status) { Send(output, status, "text/plain", 0, ""); }

    private static void Send(Stream output, string status, string mime, long size, string fields)
    {
        string headers = "HTTP/1.1 " + status + "\r\nContent-Type: " + mime +
            "\r\nCache-Control: no-store\r\nConnection: close\r\n" +
            (size >= 0 && !status.StartsWith("204") ? "Content-Length: " + size + "\r\n" : "") + fields + Policy + "\r\n";
        byte[] data = Encoding.ASCII.GetBytes(headers);
        output.Write(data, 0, data.Length);
    }

    private static string Mime(string path)
    {
        switch (Path.GetExtension(path).ToLowerInvariant())
        {
            case ".htm": case ".html": return "text/html;charset=utf-8";
            case ".css": return "text/css;charset=utf-8";
            case ".mjs": case ".js": return "text/javascript;charset=utf-8";
            case ".json": case ".map": return "application/json";
            case ".wasm": return "application/wasm";
            case ".glb": return "model/gltf-binary";
            case ".gltf": return "model/gltf+json";
            case ".woff": return "font/woff";
            case ".woff2": return "font/woff2";
            case ".ttf": return "font/ttf";
            case ".otf": return "font/otf";
            case ".jpg": case ".jpeg": return "image/jpeg";
            case ".svg": return "image/svg+xml";
            case ".png": return "image/png";
            case ".ico": return "image/x-icon";
            case ".gif": return "image/gif";
            case ".avif": return "image/avif";
            case ".webp": return "image/webp";
            case ".ktx2": return "image/ktx2";
            case ".hdr": return "image/vnd.radiance";
            case ".mp4": return "video/mp4";
            case ".webm": return "video/webm";
            case ".mp3": return "audio/mpeg";
            case ".wav": return "audio/wav";
            case ".ogg": return "audio/ogg";
            case ".txt": case ".glsl": return "text/plain;charset=utf-8";
            default: return "application/octet-stream";
        }
    }
}
