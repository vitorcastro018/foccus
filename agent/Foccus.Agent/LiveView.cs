using System.Drawing;
using System.Runtime.InteropServices;
using System.Drawing.Imaging;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace Foccus.Agent;

/// <summary>
/// Transmissão da tela sob demanda. Só acontece quando (1) a organização ligou o recurso e (2) um administrador
/// está com a tela da máquina aberta no painel. Fora disso o agente apenas pergunta ao servidor, a cada poucos
/// segundos, se há alguém assistindo (uma requisição minúscula) e NÃO captura nada. Nada é gravado em disco.
/// <see cref="Watching"/> é lido pela bandeja para avisar o colaborador.
/// </summary>
public sealed class LiveView : IDisposable
{
    private const int MaxWidth = 1280, Quality = 55;
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };

    private readonly AgentConfig _cfg;
    private readonly Thread _thread;
    private volatile bool _stop;

    public volatile bool Watching;

    public LiveView(AgentConfig cfg)
    {
        _cfg = cfg;
        _thread = new Thread(Loop) { IsBackground = true, Name = "live-view" };
        _thread.SetApartmentState(ApartmentState.STA);
        _thread.Start();
    }

    private void Loop()
    {
        while (!_stop)
        {
            var delay = 4000;
            try
            {
                var key = _cfg.GetDeviceKey();
                if (!_cfg.Policy.LiveView || key is null) { Watching = false; delay = 15000; }
                else if (!Watching) { Watching = Poll(key); delay = Watching ? 0 : 4000; }
                else
                {
                    var jpeg = Capture();
                    Watching = jpeg is not null ? Send(key, jpeg) : Poll(key);   // tela bloqueada: só confere se ainda assistem
                    delay = 700;
                }
            }
            catch (Exception e)
            {
                Watching = false; delay = 10000;
                Log.Write("tela: " + e.Message);
            }
            for (var t = 0; t < delay && !_stop; t += 100) Thread.Sleep(100);
        }
    }

    private bool Poll(string key)
    {
        using var req = new HttpRequestMessage(HttpMethod.Get, $"{_cfg.ServerUrl}/api/agent/live");
        req.Headers.Authorization = new("Bearer", key);
        using var res = Http.Send(req);
        res.EnsureSuccessStatusCode();
        return res.Content.ReadFromJsonAsync<LiveReply>().GetAwaiter().GetResult()?.Watch ?? false;
    }

    private bool Send(string key, byte[] jpeg)
    {
        using var req = new HttpRequestMessage(HttpMethod.Post, $"{_cfg.ServerUrl}/api/agent/live") { Content = new ByteArrayContent(jpeg) };
        req.Content.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
        req.Headers.Authorization = new("Bearer", key);
        using var res = Http.Send(req);
        res.EnsureSuccessStatusCode();
        return res.Content.ReadFromJsonAsync<LiveReply>().GetAwaiter().GetResult()?.Watch ?? false;
    }

    private sealed class LiveReply { [System.Text.Json.Serialization.JsonPropertyName("watch")] public bool Watch { get; set; } }

    /// <summary>JPEG reduzido do monitor onde está a janela em foco. Null se não for possível (ex.: tela bloqueada).</summary>
    private static byte[]? Capture()
    {
        try
        {
            var h = Native.ForegroundHandle();
            var screen = h != IntPtr.Zero ? Screen.FromHandle(h) : Screen.PrimaryScreen ?? Screen.AllScreens[0];
            var b = screen.Bounds;
            if (b.Width <= 0 || b.Height <= 0) return null;

            using var full = new Bitmap(b.Width, b.Height, PixelFormat.Format24bppRgb);
            using (var g = Graphics.FromImage(full)) g.CopyFromScreen(b.Location, Point.Empty, b.Size);

            var w = Math.Min(MaxWidth, b.Width);
            var hgt = (int)Math.Round(b.Height * (w / (double)b.Width));
            using var small = new Bitmap(w, hgt, PixelFormat.Format24bppRgb);
            using (var g = Graphics.FromImage(small))
            {
                g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBilinear;
                g.DrawImage(full, 0, 0, w, hgt);
            }

            var codec = ImageCodecInfo.GetImageEncoders().First(c => c.FormatID == ImageFormat.Jpeg.Guid);
            using var ps = new EncoderParameters(1);
            ps.Param[0] = new EncoderParameter(Encoder.Quality, (long)Quality);
            using var ms = new MemoryStream();
            small.Save(ms, codec, ps);
            return ms.ToArray();
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or ExternalException or InvalidOperationException) { return null; }
    }

    public void Dispose() { _stop = true; Watching = false; }
}
