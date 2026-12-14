using System;
using System.IO;
using System.Diagnostics;
using System.Runtime.InteropServices;

namespace KapowLauncher
{
    class Program
    {
        [DllImport("shell32.dll", SetLastError = true)]
        static extern IntPtr CommandLineToArgvW([MarshalAs(UnmanagedType.LPWStr)] string lpCmdLine, out int pNumArgs);

        [DllImport("kernel32.dll")]
        static extern IntPtr LocalFree(IntPtr hMem);

        [STAThread]
        static void Main(string[] args)
        {
            try
            {
                string baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
                string electronExe = Path.Combine(baseDir, "node_modules", "electron", "dist", "electron.exe");

                if (!File.Exists(electronExe))
                {
                    // Check if packaged distribution exists
                    string distExe = Path.Combine(baseDir, "dist", "win-unpacked", "Kapow.exe");
                    if (File.Exists(distExe))
                    {
                        electronExe = distExe;
                    }
                }

                if (!File.Exists(electronExe))
                {
                    System.Windows.Forms.MessageBox.Show(
                        "Could not locate Electron runtime at:\n" + electronExe,
                        "Kapow - Missing Runtime",
                        System.Windows.Forms.MessageBoxButtons.OK,
                        System.Windows.Forms.MessageBoxIcon.Error);
                    return;
                }

                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = electronExe;
                psi.WorkingDirectory = baseDir;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;

                // Strip ELECTRON_RUN_AS_NODE if inherited
                if (psi.EnvironmentVariables.ContainsKey("ELECTRON_RUN_AS_NODE"))
                {
                    psi.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
                }

                // Arguments
                string cmdArgs = "\"" + baseDir + "\"";
                if (args != null && args.Length > 0 && !string.IsNullOrEmpty(args[0]))
                {
                    cmdArgs += " \"" + args[0] + "\"";
                }
                psi.Arguments = cmdArgs;

                Process.Start(psi);
            }
            catch (Exception ex)
            {
                System.Windows.Forms.MessageBox.Show(
                    "Error launching Kapow:\n" + ex.Message,
                    "Kapow Error",
                    System.Windows.Forms.MessageBoxButtons.OK,
                    System.Windows.Forms.MessageBoxIcon.Error);
            }
        }
    }
}

