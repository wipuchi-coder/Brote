using System;
using System.IO;

// Compilar junto con desktop/Setup.cs y el ZIP como recurso "package".
class SetupIntegrityTest {
    static void Reject(string dir) {
        try { Setup.Verify(dir); }
        catch(InvalidDataException) { return; }
        throw new Exception("Se aceptó una instalación alterada");
    }
    static void Main() {
        string dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"fixture");
        Setup.Install(dir);
        Setup.Verify(dir);
        string file=Path.Combine(dir,"Brote","Brote.exe");
        byte[] bytes=File.ReadAllBytes(file);
        bytes[0]^=1;
        File.WriteAllBytes(file,bytes);
        Reject(dir);
        bytes[0]^=1;
        File.WriteAllBytes(file,bytes);
        File.Move(file,file+".missing");
        Reject(dir);
        File.Move(file+".missing",file);
        File.WriteAllText(Path.Combine(dir,"extra.js"),"");
        Reject(dir);
        Console.WriteLine("OK: original, cambio de un byte, archivo renombrado y archivo adicional");
    }
}

