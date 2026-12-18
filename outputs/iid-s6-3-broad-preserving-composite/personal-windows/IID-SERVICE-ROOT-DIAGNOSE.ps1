[CmdletBinding()]
param(
  [ValidateRange(1, 65535)]
  [int]$ApiPort = 8787
)

<#
  IID service-root diagnosis — PROCESS-ONLY and READ ONLY.

  Reads listener metadata and, when Windows permits, the listener process's current directory and
  IIPS_DATA_DIR value. It prints one JSON report to the console; it does not create a report file.

  This version makes NO HTTP/API requests. In particular, it does not call
  GET /api/investment/coverage, which can enumerate actual holdings/watchlists through the protected
  portfolio store. It does not open identity/dataset files, inspect the protected store, or read H:\\ data
  files. It does not change environment/configuration, restart a service, or write/publish data.

  It never prints the full process environment or full process command line. From the process
  environment it returns only IIPS_DATA_DIR. The result can attribute a listener process root only
  when process inspection succeeds and the serving command line identifies this checkout; it cannot
  verify dataset/identity contents or authorize a restart, mint, or persistence.

  Run from 64-bit PowerShell 7 on the Windows host. If process inspection is unsupported or denied,
  the report says UNVERIFIED. No service or data read is attempted as a fallback.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# This helper requests only PROCESS_QUERY_INFORMATION and PROCESS_VM_READ. The native offsets below
# are for a 64-bit Windows process. Any unsupported bitness/access/layout fails closed to UNVERIFIED.
$nativeTypeName = 'IipsServiceRootReadOnly.NativeProcessProbe'
$nativeProbeError = $null
if (-not ($nativeTypeName -as [type])) {
  $nativeSource = @'
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;

namespace IipsServiceRootReadOnly
{
    public sealed class ProcessContext
    {
        public bool IipsDataDirPresent { get; set; }
        public string IipsDataDir { get; set; }
        public string CurrentDirectory { get; set; }
    }

    public static class NativeProcessProbe
    {
        private const uint PROCESS_VM_READ = 0x0010;
        private const uint PROCESS_QUERY_INFORMATION = 0x0400;
        private const int ProcessBasicInformation = 0;

        [StructLayout(LayoutKind.Sequential)]
        private struct PROCESS_BASIC_INFORMATION
        {
            // The first and fourth pointer-sized fields include the NTSTATUS and KPRIORITY plus
            // their 64-bit alignment padding. PebBaseAddress is at offset 8 on x64.
            public IntPtr Reserved1;
            public IntPtr PebBaseAddress;
            public IntPtr Reserved2_0;
            public IntPtr Reserved2_1;
            public IntPtr UniqueProcessId;
            public IntPtr InheritedFromUniqueProcessId;
        }

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr OpenProcess(uint desiredAccess, bool inheritHandle, int processId);

        [DllImport("kernel32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool CloseHandle(IntPtr handle);

        [DllImport("kernel32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool IsWow64Process(IntPtr process, out bool wow64Process);

        [DllImport("kernel32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool ReadProcessMemory(
            IntPtr process,
            IntPtr baseAddress,
            [Out] byte[] buffer,
            UIntPtr size,
            out UIntPtr numberOfBytesRead);

        [DllImport("ntdll.dll")]
        private static extern int NtQueryInformationProcess(
            IntPtr process,
            int processInformationClass,
            out PROCESS_BASIC_INFORMATION processInformation,
            int processInformationLength,
            out int returnLength);

        private static IntPtr Add(IntPtr address, long offset)
        {
            return new IntPtr(address.ToInt64() + offset);
        }

        private static byte[] ReadExact(IntPtr process, IntPtr address, int count)
        {
            byte[] buffer = new byte[count];
            UIntPtr bytesRead;
            bool ok = ReadProcessMemory(process, address, buffer, new UIntPtr((uint)count), out bytesRead);
            if (!ok || bytesRead.ToUInt64() != (ulong)count)
            {
                int error = Marshal.GetLastWin32Error();
                throw new Win32Exception(error, "Could not read the target process context.");
            }
            return buffer;
        }

        private static IntPtr ReadPointer(IntPtr process, IntPtr address)
        {
            byte[] bytes = ReadExact(process, address, 8);
            return new IntPtr(BitConverter.ToInt64(bytes, 0));
        }

        private static string ReadUnicodeString(IntPtr process, IntPtr descriptorAddress)
        {
            // x64 UNICODE_STRING: Length at 0, Buffer pointer at 8.
            byte[] descriptor = ReadExact(process, descriptorAddress, 16);
            int length = BitConverter.ToUInt16(descriptor, 0);
            IntPtr buffer = new IntPtr(BitConverter.ToInt64(descriptor, 8));
            if (length == 0) return String.Empty;
            if (length > 65534 || buffer == IntPtr.Zero)
                throw new InvalidOperationException("The target process current-directory field was invalid.");
            return Encoding.Unicode.GetString(ReadExact(process, buffer, length));
        }

        private static int FindDoubleNull(List<byte> bytes)
        {
            // Environment strings are UTF-16; the block ends with two UTF-16 NUL characters.
            for (int i = 0; i + 3 < bytes.Count; i += 2)
            {
                if (bytes[i] == 0 && bytes[i + 1] == 0 && bytes[i + 2] == 0 && bytes[i + 3] == 0)
                    return i;
            }
            return -1;
        }

        private static byte[] ReadEnvironmentBlock(IntPtr process, IntPtr environmentAddress)
        {
            if (environmentAddress == IntPtr.Zero) return new byte[0];
            const int chunkSize = 1024;
            const int maximumBytes = 1024 * 1024;
            List<byte> collected = new List<byte>();
            long offset = 0;

            while (offset < maximumBytes)
            {
                byte[] chunk = new byte[chunkSize];
                UIntPtr bytesRead;
                ReadProcessMemory(
                    process,
                    Add(environmentAddress, offset),
                    chunk,
                    new UIntPtr((uint)chunk.Length),
                    out bytesRead);
                int count = checked((int)bytesRead.ToUInt64());
                if (count <= 0)
                {
                    int error = Marshal.GetLastWin32Error();
                    throw new Win32Exception(error, "Could not read the target process environment block.");
                }
                if ((count & 1) != 0)
                    throw new InvalidOperationException("The target process environment block was not UTF-16 aligned.");

                for (int i = 0; i < count; i++) collected.Add(chunk[i]);
                int terminator = FindDoubleNull(collected);
                if (terminator >= 0)
                {
                    byte[] result = new byte[terminator];
                    collected.CopyTo(0, result, 0, terminator);
                    return result;
                }

                offset += count;
                // A partial read is acceptable when it included data; the next iteration retries
                // from the first unread byte. A zero-byte read is rejected above.
            }
            throw new InvalidOperationException("The target process environment block exceeded the safe read limit or had no terminator.");
        }

        public static ProcessContext Read(int processId)
        {
            if (!Environment.Is64BitOperatingSystem || !Environment.Is64BitProcess)
                throw new PlatformNotSupportedException("Use 64-bit PowerShell on 64-bit Windows for this read-only process probe.");

            IntPtr process = OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_VM_READ, false, processId);
            if (process == IntPtr.Zero)
                throw new Win32Exception(Marshal.GetLastWin32Error(), "Could not open the listener process for read-only inspection.");

            try
            {
                bool wow64;
                if (!IsWow64Process(process, out wow64))
                    throw new Win32Exception(Marshal.GetLastWin32Error(), "Could not determine listener process bitness.");
                if (wow64)
                    throw new PlatformNotSupportedException("The listener is 32-bit; this probe will not guess its process-memory layout.");

                PROCESS_BASIC_INFORMATION basic;
                int returnLength;
                int status = NtQueryInformationProcess(
                    process,
                    ProcessBasicInformation,
                    out basic,
                    Marshal.SizeOf(typeof(PROCESS_BASIC_INFORMATION)),
                    out returnLength);
                if (status < 0 || basic.PebBaseAddress == IntPtr.Zero)
                    throw new InvalidOperationException("Windows did not provide the listener's process information block.");

                // x64 PEB.ProcessParameters is at 0x20. In RTL_USER_PROCESS_PARAMETERS,
                // CurrentDirectory is at 0x38 and Environment is at 0x80.
                IntPtr parameters = ReadPointer(process, Add(basic.PebBaseAddress, 0x20));
                if (parameters == IntPtr.Zero)
                    throw new InvalidOperationException("The listener process has no readable process-parameters block.");

                string currentDirectory = ReadUnicodeString(process, Add(parameters, 0x38));
                IntPtr environmentAddress = ReadPointer(process, Add(parameters, 0x80));
                byte[] environmentBytes = ReadEnvironmentBlock(process, environmentAddress);
                string environmentText = Encoding.Unicode.GetString(environmentBytes);

                ProcessContext result = new ProcessContext();
                result.CurrentDirectory = currentDirectory;
                result.IipsDataDirPresent = false;
                result.IipsDataDir = null;

                string[] entries = environmentText.Split(new char[] { '\0' }, StringSplitOptions.RemoveEmptyEntries);
                foreach (string entry in entries)
                {
                    int separator = entry.IndexOf('=');
                    if (separator <= 0) continue;
                    string name = entry.Substring(0, separator);
                    if (String.Equals(name, "IIPS_DATA_DIR", StringComparison.OrdinalIgnoreCase))
                    {
                        result.IipsDataDirPresent = true;
                        result.IipsDataDir = entry.Substring(separator + 1);
                        break;
                    }
                }
                return result;
            }
            finally
            {
                CloseHandle(process);
            }
        }
    }
}
'@
  try {
    Add-Type -TypeDefinition $nativeSource -Language CSharp -ErrorAction Stop
  } catch {
    $nativeProbeError = $_.Exception.Message
  }
}

$listener = [ordered]@{
  status = 'UNVERIFIED'
  port = $ApiPort
  pid = $null
  process = $null
  parentPid = $null
  parentProcess = $null
  executable = $null
  servingTree = $null
  servingTreeStatus = 'UNVERIFIED'
  error = $null
}
$processContext = $null
$processContextError = $null

try {
  $connections = @(Get-NetTCPConnection -State Listen -LocalPort $ApiPort -ErrorAction Stop)
  $ownerIds = @($connections | Select-Object -ExpandProperty OwningProcess -Unique)
  if ($ownerIds.Count -ne 1) {
    $listener.status = if ($ownerIds.Count -eq 0) { 'NO_LISTENER_FOUND' } else { 'MULTIPLE_LISTENERS_UNRESOLVED' }
    $listener.error = "Found $($ownerIds.Count) distinct listener process(es) on port $ApiPort."
  } else {
    $listenerPid = [int]$ownerIds[0]
    $apiProcess = Get-CimInstance -ClassName Win32_Process -Filter "ProcessId = $listenerPid" -ErrorAction Stop
    $parentProcess = Get-CimInstance -ClassName Win32_Process -Filter "ProcessId = $($apiProcess.ParentProcessId)" -ErrorAction SilentlyContinue

    $listener.pid = [int]$apiProcess.ProcessId
    $listener.process = [string]$apiProcess.Name
    $listener.parentPid = [int]$apiProcess.ParentProcessId
    $listener.parentProcess = if ($null -eq $parentProcess) { $null } else { [string]$parentProcess.Name }
    $listener.executable = [string]$apiProcess.ExecutablePath
    $listener.status = 'LISTENER_IDENTIFIED'

    # Record only the likely checkout path; never print the complete process command line.
    $commandLine = [string]$apiProcess.CommandLine
    $treeMatch = [regex]::Match(
      $commandLine,
      '(?i)([A-Z]:\\[^\"]*?)(?:\\frontend\\node_modules(?:\\|$)|\\frontend\\server\\executive-transport\.ts|\\server\\executive-transport\.ts)'
    )
    if ($treeMatch.Success) {
      $listener.servingTree = $treeMatch.Groups[1].Value.TrimEnd('\')
      $expectedRepoRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
      $actualTree = [System.IO.Path]::GetFullPath([string]$listener.servingTree)
      $listener.servingTreeStatus = if ([string]::Equals($actualTree, $expectedRepoRoot, [StringComparison]::OrdinalIgnoreCase)) {
        'MATCHES_THIS_CHECKOUT_PATH'
      } else {
        'DIFFERENT_CHECKOUT_PATH'
      }
    }

    if ($null -ne $nativeProbeError) {
      $processContextError = $nativeProbeError
    } else {
      try {
        $processContext = [IipsServiceRootReadOnly.NativeProcessProbe]::Read($listenerPid)
      } catch {
        $processContextError = $_.Exception.Message
      }
    }
  }
} catch {
  $listener.status = 'PROCESS_LOOKUP_FAILED'
  $listener.error = $_.Exception.Message
}

$resolvedDataRoot = $null
$rootBasis = 'UNVERIFIED'
$serviceRootStatus = 'UNVERIFIED'
if ($null -ne $processContext -and -not [string]::IsNullOrWhiteSpace($processContext.CurrentDirectory)) {
  try {
    $cwd = [string]$processContext.CurrentDirectory
    if ($processContext.IipsDataDirPresent) {
      $configuredRoot = [string]$processContext.IipsDataDir
      if ([string]::IsNullOrEmpty($configuredRoot)) {
        # In the current resolver, an explicitly empty string resolves to process.cwd().
        $resolvedDataRoot = [System.IO.Path]::GetFullPath($cwd)
        $rootBasis = 'PROCESS_IIPS_DATA_DIR_PRESENT_BUT_EMPTY_RESOLVES_TO_CURRENT_DIRECTORY'
      } elseif ($configuredRoot -match '^[A-Za-z]:(?:$|[^\\/])') {
        $rootBasis = 'UNVERIFIED_DRIVE_RELATIVE_IIPS_DATA_DIR'
      } elseif ([System.IO.Path]::IsPathFullyQualified($configuredRoot)) {
        $resolvedDataRoot = [System.IO.Path]::GetFullPath($configuredRoot)
        $rootBasis = 'LISTENER_PROCESS_IIPS_DATA_DIR'
      } elseif ([System.IO.Path]::IsPathRooted($configuredRoot)) {
        $rootBasis = 'UNVERIFIED_ROOT_RELATIVE_IIPS_DATA_DIR'
      } else {
        $resolvedDataRoot = [System.IO.Path]::GetFullPath((Join-Path $cwd $configuredRoot))
        $rootBasis = 'LISTENER_PROCESS_RELATIVE_IIPS_DATA_DIR'
      }
    } else {
      $resolvedDataRoot = [System.IO.Path]::GetFullPath((Join-Path $cwd '.iips-data'))
      $rootBasis = 'LISTENER_PROCESS_IIPS_DATA_DIR_ABSENT_CWD_FALLBACK'
    }

    if ($null -ne $resolvedDataRoot -and $listener.servingTreeStatus -eq 'MATCHES_THIS_CHECKOUT_PATH') {
      $serviceRootStatus = 'RESOLVED_FROM_LISTENER_PROCESS_CONTEXT'
    } elseif ($null -ne $resolvedDataRoot) {
      $serviceRootStatus = 'PROCESS_CONTEXT_READ_BUT_SERVING_CODE_UNVERIFIED'
    }
  } catch {
    $rootBasis = 'UNVERIFIED_PATH_RESOLUTION'
    $serviceRootStatus = 'UNVERIFIED'
    $resolvedDataRoot = $null
    $processContextError = $_.Exception.Message
  }
}

$report = [ordered]@{
  schema = 'iips.iid.service-root-diagnosis/v1'
  generatedAt = [DateTime]::UtcNow.ToString('o')
  readOnly = $true
  networkRequests = 0
  listener = $listener
  listenerProcessContext = if ($null -eq $processContext) {
    [ordered]@{
      status = 'UNVERIFIED'
      error = $processContextError
    }
  } else {
    [ordered]@{
      status = if ($null -eq $resolvedDataRoot) { 'UNVERIFIED' } else { 'READ_FROM_LISTENER_PROCESS' }
      iipsDataDirPresent = [bool]$processContext.IipsDataDirPresent
      iipsDataDir = if ($processContext.IipsDataDirPresent) { [string]$processContext.IipsDataDir } else { $null }
      currentDirectory = [string]$processContext.CurrentDirectory
      resolvedDataRoot = $resolvedDataRoot
      resolutionBasis = $rootBasis
      serviceRootStatus = $serviceRootStatus
      error = $processContextError
    }
  }
  note = 'Process metadata only. No HTTP/API requests, dataset or identity file reads, or portfolio-store access were performed. Root attribution requires listener process context and a command line matching this checkout; this is not a dataset/identity verification or operational authorization.'
}

$report | ConvertTo-Json -Depth 8
