$BASE = "http://localhost:8081/api"
$PROM = "http://localhost:9090/api/v1/query"

Write-Host ""
Write-Host "=======================================" -ForegroundColor Cyan
Write-Host "   EasyDoc Load + Concurrency Simulator" -ForegroundColor Cyan
Write-Host "=======================================" -ForegroundColor Cyan

function Invoke-Api($method, $path, $body, $token) {
    $uri  = "$BASE$path"
    $hdrs = @{ "Content-Type" = "application/json" }
    if ($token) { $hdrs["Authorization"] = "Bearer $token" }
    try {
        $params = @{ Uri = $uri; Method = $method; Headers = $hdrs; ErrorAction = "Stop" }
        if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
        return Invoke-RestMethod @params
    } catch {
        $msg = $_.Exception.Message
        try {
            if ($_.Exception.Response) {
                $msg = [System.IO.StreamReader]::new($_.Exception.Response.GetResponseStream()).ReadToEnd()
            }
        } catch {}
        Write-Host "    API $method $path FAILED: $msg" -ForegroundColor DarkRed
        return $null
    }
}

function Login($email, $pass) {
    $r = Invoke-Api "POST" "/auth/login" @{email=$email; password=$pass} $null
    return $r.token
}

function QueryProm($q, $label) {
    try {
        $r   = Invoke-RestMethod -Uri "$PROM`?query=$([uri]::EscapeDataString($q))" -ErrorAction Stop
        $val = $r.data.result | ForEach-Object { $_.value[1] } | Measure-Object -Sum | Select-Object -Expand Sum
        $val = [math]::Round($val, 4)
        Write-Host ("  {0,-50} {1}" -f $label, $val) -ForegroundColor Cyan
        return $val
    } catch {
        Write-Host ("  {0,-50} N/A" -f $label) -ForegroundColor DarkGray
        return 0
    }
}

# ── 0. Wait for backend ───────────────────────────────────────────────────────
Write-Host "`n[0] Checking backend health..." -ForegroundColor Yellow
$ready = $false
for ($i = 0; $i -lt 12; $i++) {
    try {
        # Any HTTP response (including 401/400) means the backend is up
        Invoke-RestMethod -Uri "$BASE/doctors" -ErrorAction Stop | Out-Null
        $ready = $true; break
    } catch {
        $code = $_.Exception.Response.StatusCode.value__
        if ($code -ge 400 -and $code -lt 600) { $ready = $true; break }
    }
    Write-Host "    Waiting for backend... ($($i+1)/12)" -ForegroundColor DarkYellow
    Start-Sleep -Seconds 5
}
if (-not $ready) {
    Write-Host "  Backend not reachable at :8081 -- is docker-compose up?" -ForegroundColor Red
    exit 1
}
Write-Host "  Backend is UP" -ForegroundColor Green

# ── 1. Register 8 test patients ───────────────────────────────────────────────
Write-Host "`n[1] Registering 8 test patients..." -ForegroundColor Yellow
$tokens = @()
foreach ($n in 1..8) {
    $email = "loadtest$n@easydoc.sim"
    Invoke-Api "POST" "/auth/register" @{email=$email; password="Test1234!"; fullName="Load Patient $n"; role="PATIENT"} $null | Out-Null
    $tok = Login $email "Test1234!"
    if ($tok) {
        $tokens += $tok
        Write-Host "  Patient $n ready" -ForegroundColor Green
    } else {
        Write-Host "  Patient $n login FAILED ($email)" -ForegroundColor Red
    }
}
if ($tokens.Count -eq 0) {
    Write-Host "  No patient tokens -- check backend logs." -ForegroundColor Red
    exit 1
}
Write-Host "  Got $($tokens.Count) patient tokens" -ForegroundColor Green

# ── 2. Register 3 doctors ─────────────────────────────────────────────────────
Write-Host "`n[2] Registering 3 test doctors..." -ForegroundColor Yellow
$docSpecialties = @("Cardiology", "General Medicine", "Neurology")
foreach ($i in 0..2) {
    $email = "simdoctor$i@easydoc.sim"
    Invoke-Api "POST" "/auth/register" @{email=$email; password="Test1234!"; fullName="Dr Sim $i"; role="DOCTOR"; specialty=$docSpecialties[$i]} $null | Out-Null
    $tok = Login $email "Test1234!"
    if ($tok) {
        Invoke-Api "PATCH" "/doctors/me/profile"      @{specialty=$docSpecialties[$i]} $tok | Out-Null
        Invoke-Api "PATCH" "/doctors/me/availability" @{available=$true}               $tok | Out-Null
        Write-Host "  Doctor $i ready -- $($docSpecialties[$i])" -ForegroundColor Green
    } else {
        Write-Host "  Doctor $i login FAILED ($email)" -ForegroundColor Red
    }
}

# ── 3. Fetch doctor list ──────────────────────────────────────────────────────
Write-Host "`n[3] Fetching available doctors..." -ForegroundColor Yellow
$doctors = @(Invoke-Api "GET" "/doctors" $null $tokens[0])
Write-Host "  API returned $($doctors.Count) doctor(s)" -ForegroundColor $(if ($doctors.Count -eq 0) { "Red" } else { "Green" })

if ($doctors.Count -eq 0) {
    Write-Host "  DEBUG: trying raw call..." -ForegroundColor DarkYellow
    try {
        $raw = Invoke-RestMethod -Uri "$BASE/doctors" -Headers @{ Authorization = "Bearer $($tokens[0])" } -ErrorAction Stop
        Write-Host "  Raw type: $($raw.GetType().Name)" -ForegroundColor DarkYellow
        Write-Host "  Raw value: $($raw | ConvertTo-Json -Depth 1 -Compress)" -ForegroundColor DarkYellow
    } catch {
        Write-Host "  Raw call failed: $_" -ForegroundColor Red
    }
    Write-Host "  No available doctors. Stopping." -ForegroundColor Red
    exit 1
}

$doc = $doctors[0]
Write-Host "  Using: $($doc.user.fullName) ID=$($doc.id) specialty=$($doc.specialty)" -ForegroundColor Green

# ── 4. Load today's slots ────────────────────────────────────────────────────
Write-Host "`n[4] Loading slots for today..." -ForegroundColor Yellow
$today     = (Get-Date).ToString("yyyy-MM-dd")
$slotsRaw  = @(Invoke-Api "GET" "/doctors/$($doc.id)/slots?date=$today" $null $tokens[0])
$avail     = @($slotsRaw | Where-Object { $_.status -eq "AVAILABLE" })
Write-Host "  Total: $($slotsRaw.Count), available: $($avail.Count)" -ForegroundColor Green

if ($avail.Count -eq 0) {
    Write-Host "  No available slots today. Stopping." -ForegroundColor Red
    exit 1
}
$target = $avail[0]
Write-Host "  Target slot: ID=$($target.id) at $($target.startTime)" -ForegroundColor Green

# ── 5. Concurrent race: 8 patients -> 1 slot ─────────────────────────────────
Write-Host "`n[5] Firing concurrent booking race (8 patients -> 1 slot)..." -ForegroundColor Yellow
$jobs = foreach ($tok in $tokens) {
    Start-Job -ScriptBlock {
        param($base, $tok, $docId, $slotId)
        $h = @{ Authorization = "Bearer $tok"; "Content-Type" = "application/json" }
        $b = @{ doctorId=[int]$docId; slotId=[int]$slotId; urgency="NORMAL"; notes="concurrency-test" } | ConvertTo-Json
        try {
            Invoke-RestMethod -Uri "$base/appointments" -Method POST -Body $b -Headers $h -ErrorAction Stop | Out-Null
            "SUCCESS"
        } catch { "CONFLICT" }
    } -ArgumentList $BASE, $tok, $doc.id, $target.id
}
$results    = $jobs | Wait-Job | Receive-Job
$jobs | Remove-Job -Force
$succeeded  = @($results | Where-Object { $_ -eq "SUCCESS" }).Count
$blocked    = @($results | Where-Object { $_ -eq "CONFLICT" }).Count
Write-Host "  Booked:           $succeeded" -ForegroundColor Green
Write-Host "  Blocked (locked): $blocked   <- deadlocks avoided" -ForegroundColor Yellow

# ── 6. Normal bookings on remaining slots ────────────────────────────────────
Write-Host "`n[6] Normal traffic bookings..." -ForegroundColor Yellow
$remaining = @($avail | Select-Object -Skip 1 -First 7)
$booked    = 0
foreach ($slot in $remaining) {
    $tok = $tokens[$booked % $tokens.Count]
    $r   = Invoke-Api "POST" "/appointments" @{ doctorId=[int]$doc.id; slotId=[int]$slot.id; urgency="NORMAL"; notes="normal-traffic" } $tok
    if ($r) { $booked++ }
}
Write-Host "  Normal bookings: $booked" -ForegroundColor Green

# ── 7. Emergency bookings ─────────────────────────────────────────────────────
Write-Host "`n[7] Emergency bookings (3)..." -ForegroundColor Yellow
$emergencies = 0
foreach ($tok in ($tokens | Select-Object -First 3)) {
    $r = Invoke-Api "POST" "/appointments/emergency" @{
        doctorId      = [int]$doc.id
        symptoms      = "Chest pain simulation"
        priorityLevel = "HIGH"
        urgencyScore  = 9
    } $tok
    if ($r) { $emergencies++ }
}
Write-Host "  Emergency bookings: $emergencies" -ForegroundColor Green

# ── 8. Burst read traffic (100 requests via 20 parallel jobs) ─────────────────
Write-Host "`n[8] Generating read traffic (100 requests)..." -ForegroundColor Yellow
$readJobs = foreach ($n in 1..20) {
    $tok = $tokens[$n % $tokens.Count]
    Start-Job -ScriptBlock {
        param($base, $tok)
        $h = @{ Authorization = "Bearer $tok" }
        foreach ($x in 1..5) {
            try { Invoke-RestMethod -Uri "$base/doctors"         -Headers $h -ErrorAction SilentlyContinue | Out-Null } catch {}
            try { Invoke-RestMethod -Uri "$base/appointments/my" -Headers $h -ErrorAction SilentlyContinue | Out-Null } catch {}
        }
    } -ArgumentList $BASE, $tok
}
$readJobs | Wait-Job | Out-Null
$readJobs | Remove-Job -Force
Write-Host "  100+ requests sent" -ForegroundColor Green

# ── 9. Wait for Prometheus scrape ─────────────────────────────────────────────
Write-Host "`n[9] Waiting 20s for Prometheus scrape..." -ForegroundColor Yellow
Start-Sleep -Seconds 20

# ── 10. Metrics report ────────────────────────────────────────────────────────
Write-Host ""
Write-Host "=======================================" -ForegroundColor Cyan
Write-Host "           METRICS REPORT" -ForegroundColor Cyan
Write-Host "=======================================" -ForegroundColor Cyan

Write-Host "`n--- Booking Reliability ---" -ForegroundColor Magenta
QueryProm "easydoc_booking_success_total"    "Total appointments booked"
QueryProm "easydoc_booking_conflicts_total"  "Double-bookings blocked (deadlocks avoided)"
QueryProm "easydoc_emergency_bookings_total" "Emergency bookings handled"

Write-Host "`n--- Concurrency & Throughput ---" -ForegroundColor Magenta
QueryProm "tomcat_threads_busy_threads"                                                                            "Active concurrent threads"
QueryProm "tomcat_threads_config_max_threads"                                                                      "Max thread capacity"
QueryProm "sum(rate(http_server_requests_seconds_count[5m]))"                                                      "Requests/sec (last 5m)"
QueryProm "sum(http_server_requests_seconds_count)"                                                                "Total HTTP requests served"

Write-Host "`n--- Response Time ---" -ForegroundColor Magenta
QueryProm "sum(rate(http_server_requests_seconds_sum[5m])) / sum(rate(http_server_requests_seconds_count[5m]))"   "Avg response time (s)"
QueryProm "histogram_quantile(0.95, sum(rate(http_server_requests_seconds_bucket[5m])) by (le))"                  "p95 response time (s)"
QueryProm "histogram_quantile(0.99, sum(rate(http_server_requests_seconds_bucket[5m])) by (le))"                  "p99 response time (s)"

Write-Host "`n--- Queue (RabbitMQ) ---" -ForegroundColor Magenta
QueryProm "rabbitmq_queue_messages_ready"                                        "Messages in queue"
QueryProm "sum(rate(rabbitmq_channel_messages_published_total[5m]))"             "Messages published/sec"

Write-Host "`n--- JVM Health ---" -ForegroundColor Magenta
QueryProm "sum(jvm_memory_used_bytes{area='heap'})"                              "JVM heap used (bytes)"
QueryProm "jvm_threads_live_threads"                                             "Live JVM threads"

Write-Host ""
Write-Host "=======================================" -ForegroundColor Cyan
Write-Host "  Simulation summary:" -ForegroundColor Cyan
Write-Host "  Concurrent users:    $($tokens.Count)" -ForegroundColor White
Write-Host "  Race - succeeded:    $succeeded / $($tokens.Count)" -ForegroundColor White
Write-Host "  Deadlocks avoided:   $blocked" -ForegroundColor White
Write-Host "  Emergency bookings:  $emergencies" -ForegroundColor White
Write-Host "  Normal bookings:     $booked" -ForegroundColor White
Write-Host "=======================================" -ForegroundColor Cyan
Write-Host ""
