using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Reflection;
using System.Windows.Forms;
[assembly: AssemblyTitle("Instalador de Brote")]
[assembly: AssemblyDescription("Instalador de Brote")]
[assembly: AssemblyProduct("Brote")]
[assembly: AssemblyCompany("Holger Andrés Meneses Jaramillo")]
[assembly: AssemblyCopyright("Copyright (c) 2026 Holger Andrés Meneses Jaramillo")]
[assembly: AssemblyFileVersion("0.3.8.0")]
[assembly: AssemblyInformationalVersion("0.3.8")]
[assembly: AssemblyVersion("0.3.8.0")]

class Setup {
    public static void Verify(string destination) {
        var expected=new System.Collections.Generic.HashSet<string>(StringComparer.OrdinalIgnoreCase);
        using(var source=typeof(Setup).Assembly.GetManifestResourceStream("package"))
        using(var zip=new ZipArchive(source,ZipArchiveMode.Read))
        using(var hash=System.Security.Cryptography.SHA256.Create()) {
            foreach(var entry in zip.Entries) {
                if(entry.Name.Length==0) continue;
                string path=Path.Combine(destination,entry.FullName.Replace('/','\\'));
                if(!expected.Add(path)) throw new InvalidDataException();
            }
            CheckTree(destination,expected);
            if(expected.Count!=0) throw new InvalidDataException();
            foreach(var entry in zip.Entries) {
                if(entry.Name.Length==0) continue;
                using(var original=entry.Open())
                using(var installed=File.OpenRead(Path.Combine(destination,entry.FullName))) {
                    if(installed.Length!=entry.Length ||
                       !System.Linq.Enumerable.SequenceEqual(hash.ComputeHash(original),hash.ComputeHash(installed)))
                        throw new InvalidDataException();
                }
            }
        }
    }

    static void CheckTree(string dir,System.Collections.Generic.HashSet<string> expected) {
        if((File.GetAttributes(dir)&FileAttributes.ReparsePoint)!=0) throw new InvalidDataException();
        foreach(string file in Directory.GetFiles(dir))
            if(!expected.Remove(file) || (File.GetAttributes(file)&FileAttributes.ReparsePoint)!=0)
                throw new InvalidDataException();
        foreach(string child in Directory.GetDirectories(dir)) CheckTree(child,expected);
    }

    public static void Install(string destination) {
        if(Directory.Exists(destination)) throw new IOException();
        string stage=destination+"-"+Guid.NewGuid().ToString("N");
        Directory.CreateDirectory(stage);
        using(var source=typeof(Setup).Assembly.GetManifestResourceStream("package"))
        using(var zip=new ZipArchive(source,ZipArchiveMode.Read)) {
            zip.ExtractToDirectory(stage);
        }
        if(!File.Exists(Path.Combine(stage,"Brote","Brote.exe"))) throw new InvalidDataException();
        for(int attempt=0; ; attempt++) {
            try { Directory.Move(stage,destination); break; }
            catch(IOException) {
                if(Directory.Exists(destination) || attempt>=20) throw;
                System.Threading.Thread.Sleep(250);
            }
        }
    }

    [STAThread] static void Main() {
        Application.EnableVisualStyles();
        string dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Brote-0.3.8");
        string exe=Path.Combine(dir,"Brote","Brote.exe");
        bool existing=Directory.Exists(dir);
        if(!existing && MessageBox.Show("Demo de Brote para Windows. Instalar para tu usuario en "+dir+
            "\n\nLa biblioteca opcional se guarda aparte, sin cifrado propio. La conexión con WhatsApp solo se inicia si la activas. ¿Instalar y abrir Brote?",
            "Brote · Instalación",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes) return;
        try {
            if(!existing) Install(dir);
            Verify(dir);
        } catch {
            MessageBox.Show("No se pudo instalar o verificar Brote. No se abrió la aplicación. Comprueba el espacio, los permisos y que los archivos correspondan a esta versión en "+dir,"Brote");
            return;
        }
        try {
            Process.Start(exe);
        } catch { MessageBox.Show("No se pudo iniciar Brote en "+dir,"Brote"); }
    }
}
