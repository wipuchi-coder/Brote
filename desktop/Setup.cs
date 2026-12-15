using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Reflection;
using System.Windows.Forms;
[assembly: AssemblyTitle("Instalar Brote 0.3.4")]
[assembly: AssemblyVersion("0.3.4.0")]

class Setup {
    public static void Install(string destination) {
        if(Directory.Exists(destination)) throw new IOException();
        string stage=destination+"-"+Guid.NewGuid().ToString("N");
        Directory.CreateDirectory(stage);
        using(var source=typeof(Setup).Assembly.GetManifestResourceStream("package"))
        using(var zip=new ZipArchive(source,ZipArchiveMode.Read)) {
            zip.ExtractToDirectory(stage);
        }
        if(!File.Exists(Path.Combine(stage,"Brote","Brote.exe"))) throw new InvalidDataException();
        Directory.Move(stage,destination);
    }

    [STAThread] static void Main() {
        Application.EnableVisualStyles();
        string dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Brote-0.3.4");
        string exe=Path.Combine(dir,"Brote","Brote.exe");
        if(Directory.Exists(dir)) {
            MessageBox.Show("La carpeta ya existe. No se reemplazó ningún archivo. Busca Brote.exe en "+dir+"\\Brote.","Brote");
            return;
        }
        if(MessageBox.Show("Vista previa privada para Windows. Instalar para tu usuario en "+dir+
            "\n\nLa biblioteca opcional se guarda aparte, sin cifrado propio. La conexión con WhatsApp solo se inicia si la activas. ¿Instalar y abrir Brote?",
            "Brote · Instalación",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes) return;
        try {
            Install(dir);
            Process.Start(new ProcessStartInfo("explorer.exe","/select,\""+exe+"\""){UseShellExecute=false});
            Process.Start(exe);
        } catch { MessageBox.Show("No se pudo completar la instalación o el inicio. Comprueba el espacio y la carpeta "+dir,"Brote"); }
    }
}
