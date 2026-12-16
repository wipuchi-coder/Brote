using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Threading;
using System.Windows.Forms;
using System.Reflection;
[assembly: AssemblyTitle("Brote")]
[assembly: AssemblyDescription("Brote")]
[assembly: AssemblyProduct("Brote")]
[assembly: AssemblyCompany("Holger Andrés Meneses Jaramillo")]
[assembly: AssemblyCopyright("Copyright (c) 2026 Holger Andrés Meneses Jaramillo")]
[assembly: AssemblyFileVersion("0.3.8.0")]
[assembly: AssemblyInformationalVersion("0.3.8")]
[assembly: AssemblyVersion("0.3.8.0")]

class Launcher : Form {
    Process child;
    bool closing, ready;
    CheckBox save = new CheckBox();
    Button open = new Button();
    Label code = new Label();
    Label help = new Label();
    DateTime expires;
    const string Url = "http://127.0.0.1:3787/";
    Launcher() {
        Text="Brote · 0.3.8";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Font=new Font("Segoe UI",11);
        AutoScaleMode=AutoScaleMode.Dpi;
        BackColor=Color.White;
        ForeColor=Color.FromArgb(23,65,50);
        ClientSize=new Size(490,448);
        FormBorderStyle=FormBorderStyle.FixedSingle;
        MaximizeBox=false;
        StartPosition=FormStartPosition.CenterScreen;
        var title=new Label{Text="Brote",Font=new Font("Georgia",26,FontStyle.Bold)};
        title.SetBounds(30,20,420,50);
        help.Text="Abriendo tu panel local… Deja esta ventana abierta mientras estudias.";
        help.SetBounds(32,79,428,64);
        save.Text="Conservar mi biblioteca en este PC";
        save.Checked=File.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"BroteDemo036","library.sqlite"));
        save.SetBounds(30,145,425,32);
        var info=new Label{Text="Si trabajas en modo temporal, pulsa Conservar biblioteca en el navegador para guardar tus cambios sin cifrado propio. WhatsApp es opcional y requiere volver a vincular al reiniciar.",Font=new Font("Segoe UI",10)};
        info.SetBounds(32,181,428,84);
        open.Text=save.Checked?"Abrir mi biblioteca":"Abrir Brote";
        save.CheckedChanged+=delegate {open.Text=save.Checked?"Abrir mi biblioteca":"Abrir en modo temporal";};
        open.FlatStyle=FlatStyle.Flat;
        open.ForeColor=Color.White;
        open.BackColor=Color.FromArgb(26,95,70);
        open.SetBounds(32,273,426,48);
        open.Click+=delegate { if(child==null) StartPanel(); else RequestCode(); };
        code.Font=new Font("Consolas",22,FontStyle.Bold);
        code.TextAlign=ContentAlignment.MiddleCenter;
        code.SetBounds(26,329,438,49);
        var hint=new Label{Text="Acceso automático de un solo uso\nNo compartas la pantalla ni el código.",TextAlign=ContentAlignment.MiddleCenter};
        hint.SetBounds(20,380,450,55);
        Controls.AddRange(new Control[]{title,help,save,info,open,code,hint});
        AcceptButton=open;
        var timer=new System.Windows.Forms.Timer{Interval=1000};
        timer.Tick+=delegate { if(DateTime.UtcNow>=expires) code.Text=""; };
        timer.Start();
        FormClosing+=(sender,e)=>{
            if(ready && !save.Checked && child!=null && !child.HasExited && e.CloseReason==CloseReason.UserClosing &&
                MessageBox.Show("Los cambios temporales se perderán. Vuelve al panel para revisar tus enlaces antes de salir. ¿Cerrar de todas formas?",
                    "Brote",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes) {
                e.Cancel=true;
                return;
            }
            closing=true;
            timer.Stop();
            if(child==null || child.HasExited) return;
            try { child.StandardInput.WriteLine("quit"); } catch(IOException) {}
            if(!child.WaitForExit(3000)) child.Kill();
        };
    }
    void RequestCode() {
        open.Enabled=false;
        try { child.StandardInput.WriteLine("code"); }
        catch(IOException) { Close(); }
    }
    void Receive(string line) {
        if(closing) return;
        if(line=="ready") {
            ready=true;
            help.Text="Panel local en "+Url+"\nCierra esta ventana para detener Brote.";
            RequestCode();
            return;
        }
        if(line=="saved") {
            save.Checked=true;
            open.Text="Volver a abrir el panel";
            return;
        }
        if(!ready) return;
        if(line=="wait") { code.Text="Espera 30 segundos"; }
        else if(System.Text.RegularExpressions.Regex.IsMatch(line,@"^[A-Za-z0-9_-]{43}$")) {
            code.Text="";
            try { Process.Start(new ProcessStartInfo(Url+"#brote="+line){UseShellExecute=true}); }
            catch { MessageBox.Show("Comprueba tu navegador predeterminado y pulsa Volver a abrir el panel."); }
        } else return;
        expires=DateTime.UtcNow.AddMinutes(2);
        open.Text="Volver a abrir el panel";
        open.Enabled=true;
    }
    void StartPanel() {
        save.Enabled=open.Enabled=false;
        string dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"app");
        var start=new ProcessStartInfo(Path.Combine(dir,"node.exe"),"start.mjs"+(save.Checked?" --save":"")){
            WorkingDirectory=dir,UseShellExecute=false,CreateNoWindow=true,
            RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true
        };
        start.EnvironmentVariables.Remove("NODE_OPTIONS");
        start.EnvironmentVariables.Remove("NODE_PATH");
        start.EnvironmentVariables.Remove("NODE_TLS_REJECT_UNAUTHORIZED");
        start.EnvironmentVariables.Remove("NODE_EXTRA_CA_CERTS");
        start.EnvironmentVariables.Remove("NODE_USE_ENV_PROXY");
        child=new Process{StartInfo=start,EnableRaisingEvents=true,SynchronizingObject=this};
        child.OutputDataReceived+=(s,e)=>{if(e.Data!=null) Receive(e.Data);};
        child.Exited+=delegate {
            if(!closing) { MessageBox.Show("No se pudo mantener abierto Brote. Comprueba el puerto 3787 y la carpeta app."); Close(); }
        };
        try {
            child.Start();
            child.BeginOutputReadLine();
            child.BeginErrorReadLine();
        } catch {
            child=null;
            MessageBox.Show("Extrae el paquete completo antes de abrir Brote.");
            Close();
        }
    }
    [STAThread] static void Main() {
        bool first;
        using(var guard=new Mutex(true,@"Local\BroteDemo036",out first)) {
            if(!first) { MessageBox.Show("Brote ya está abierto."); return; }
            Application.EnableVisualStyles();
            var launcher = new Launcher();
            launcher.Shown += delegate { launcher.StartPanel(); };
            Application.Run(launcher);
        }
    }
}
