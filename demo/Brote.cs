using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
[assembly: AssemblyTitle("Brote Demo")]
[assembly: AssemblyCompany("wipuchi-coder")]
[assembly: AssemblyVersion("0.3.5.4")]

public class Brote {
    public readonly Window View;
    readonly string[][] rows;
    readonly bool[] done = new bool[6], shown = new bool[6];
    readonly string[] notes = new string[6];
    readonly string[] manual = new string[6];
    bool rendering;
    int index;
    public const string FeedbackUrl = "https://github.com/wipuchi-coder/Brote-demo/issues/new?template=experiencia.yml";

    static string Resource(string name) {
        using(var reader = new StreamReader(typeof(Brote).Assembly.GetManifestResourceStream(name)))
            return reader.ReadToEnd();
    }
    T Get<T>(string name) where T:class { return (T)View.FindName(name); }
    Button Btn(string name) { return Get<Button>(name); }
    TextBlock Text(string name) { return Get<TextBlock>(name); }

    public Brote() {
        rows = Array.ConvertAll(Resource("plan").Split('\n'),line => line.Split('\t'));
        View = (Window)XamlReader.Parse(Resource("window"));
        var category = Get<ComboBox>("Category");
        category.SelectionChanged += delegate {
            if(rendering || category.SelectedIndex < 0) return;
            manual[index] = category.SelectedIndex == 0 ? null : (string)category.SelectedItem;
            Render();
        };
        Get<TextBox>("Notes").TextChanged += delegate { notes[index] = Get<TextBox>("Notes").Text; };
        Btn("Reveal").Click += delegate { shown[index] = !shown[index]; Render(); };
        Btn("Done").Click += delegate { done[index] = !done[index]; Render(); };
        Btn("Next").Click += delegate { index = index < 3 ? 3 : 0; Render(); };
        Btn("Feedback").Click += delegate {
            if(MessageBox.Show(View,"Se abrirá GitHub en tu navegador. Necesitas una cuenta y tu comentario será público. No incluyas datos personales. Brote no envía tus notas. ¿Continuar?",
                "Compartir opinión", MessageBoxButton.YesNo, MessageBoxImage.Information) != MessageBoxResult.Yes) return;
            try { Process.Start(new ProcessStartInfo(FeedbackUrl) {UseShellExecute=true}); }
            catch { MessageBox.Show(View,"Visita github.com/wipuchi-coder/Brote-demo/issues para comentar."); }
        };
        Render();
    }
    void Render() {
        rendering = true;
        var category = Get<ComboBox>("Category");
        category.Items.Clear();
        category.Items.Add("Auto · " + rows[index][0]);
        foreach(var row in rows)
            if(row[0]!=rows[index][0] && !category.Items.Contains(row[0])) category.Items.Add(row[0]);
        if(manual[index]==null) category.SelectedIndex=0;
        else category.SelectedItem=manual[index];
        rendering = false;
        int start = index/3*3, count = 0;
        var cards = Get<StackPanel>("Cards");
        cards.Children.Clear();
        for(int i=start;i<start+3;i++) {
            int target = i;
            if(done[i]) count++;
            var label = new TextBlock { TextWrapping=TextWrapping.Wrap,
                Text=(done[i] ? "✓   " : "0"+(i-start+1)+"   ")+(manual[i] ?? rows[i][0])+"\n"+rows[i][1] };
            var card = new Button {Content=label, Margin=new Thickness(0,0,0,9),
                Background=i==index ? new SolidColorBrush(Color.FromRgb(192,228,203)) : Brushes.White};
            System.Windows.Automation.AutomationProperties.SetName(card,label.Text);
            card.Click += delegate { index=target; Render(); Btn("Reveal").Focus(); };
            cards.Children.Add(card);
        }
        Text("Day").Text = start==0 ? "DÍA 1   /   HOY" : "DÍA 2   /   SIMULACIÓN";
        Text("Headline").Text = count==3 ? "¡Completaste el plan del día!" : "Tres ideas para aprender hoy";
        Text("Score").Text = count+" de 3 completadas";
        Get<ProgressBar>("Progress").Value=count;
        Btn("Next").Content=start==0 ? "Simular otro día   →" : "←   Volver a hoy";
        Text("Topic").Text=(manual[index]==null ? "Automática" : "Manual")+" · 2 min";
        Text("TitleText").Text=rows[index][1];
        Text("Question").Text=rows[index][2];
        Text("Answer").Text=rows[index][3];
        Text("Answer").Visibility=shown[index]?Visibility.Visible:Visibility.Collapsed;
        Btn("Reveal").Content=shown[index]?"Ocultar respuesta":"Ver respuesta";
        Get<TextBox>("Notes").Text=notes[index] ?? "";
        Btn("Done").Content=done[index]?"Desmarcar tarea":"Marcar como aprendida";
    }
    [STAThread] public static void Main() {
        bool first;
        using(var mutex=new Mutex(true,@"Local\BroteDemo_030",out first)) {
            if(!first) { MessageBox.Show("Brote ya está abierto. Busca su ventana en la barra de tareas.","Brote"); return; }
            var app=new Application();
            app.Run(new Brote().View);
        }
    }
}
