# Prints current weather and a short forecast as JSON.
# Without -Ciudad, it uses Madrid, Spain.
param(
    [ValidateNotNullOrEmpty()][string]$Ciudad = 'Madrid',
    [ValidateRange(1, 16)][int]$Dias = 3
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

# WMO weather codes used by Open-Meteo
$codes = @{
    0 = 'Despejado'; 1 = 'Mayormente despejado'; 2 = 'Parcialmente nublado'; 3 = 'Nublado'
    45 = 'Niebla'; 48 = 'Niebla con escarcha'
    51 = 'Llovizna ligera'; 53 = 'Llovizna moderada'; 55 = 'Llovizna intensa'
    56 = 'Llovizna helada ligera'; 57 = 'Llovizna helada intensa'
    61 = 'Lluvia ligera'; 63 = 'Lluvia moderada'; 65 = 'Lluvia intensa'
    66 = 'Lluvia helada ligera'; 67 = 'Lluvia helada intensa'
    71 = 'Nevada ligera'; 73 = 'Nevada moderada'; 75 = 'Nevada intensa'; 77 = 'Granos de nieve'
    80 = 'Chubascos ligeros'; 81 = 'Chubascos moderados'; 82 = 'Chubascos violentos'
    85 = 'Chubascos de nieve ligeros'; 86 = 'Chubascos de nieve intensos'
    95 = 'Tormenta'; 96 = 'Tormenta con granizo ligero'; 99 = 'Tormenta con granizo intenso'
}

try {
    $name = [uri]::EscapeDataString($Ciudad)
    $geo = Invoke-RestMethod -TimeoutSec 15 "https://geocoding-api.open-meteo.com/v1/search?name=$name&count=5&language=es&format=json"
    if (-not $geo.results) { throw "No se encontró la ciudad '$Ciudad'." }
    $places = @($geo.results)
    $place = $places[0]
    $region = $place.admin1
    $city = $place.name
    $others = @($places | Select-Object -Skip 1 | ForEach-Object { (@($_.name, $_.admin1, $_.country) | Where-Object { $_ }) -join ', ' })

    # Invariant culture: the URL needs decimal points even on Spanish Windows
    $inv = [cultureinfo]::InvariantCulture
    $lat = ([double]$place.latitude).ToString($inv)
    $lon = ([double]$place.longitude).ToString($inv)

    $url = "https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon&timezone=auto&forecast_days=$Dias" +
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m' +
        '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    $w = Invoke-RestMethod -TimeoutSec 15 $url

    $forecast = for ($i = 0; $i -lt $w.daily.time.Count; $i++) {
        [ordered]@{
            fecha              = $w.daily.time[$i]
            estado             = $codes[[int]$w.daily.weather_code[$i]]
            max_c              = $w.daily.temperature_2m_max[$i]
            min_c              = $w.daily.temperature_2m_min[$i]
            prob_lluvia_pct    = $w.daily.precipitation_probability_max[$i]
        }
    }

    [ordered]@{
        ubicacion         = (@($city, $region, $place.country) | Where-Object { $_ }) -join ', '
        otras_coincidencias = $others
        hora_local        = $w.current.time
        actual            = [ordered]@{
            estado           = $codes[[int]$w.current.weather_code]
            temperatura_c    = $w.current.temperature_2m
            sensacion_c      = $w.current.apparent_temperature
            humedad_pct      = $w.current.relative_humidity_2m
            precipitacion_mm = $w.current.precipitation
            viento_kmh       = $w.current.wind_speed_10m
        }
        pronostico        = @($forecast)
    } | ConvertTo-Json -Depth 5
}
catch {
    [Console]::Error.WriteLine("Error al consultar el clima: $($_.Exception.Message)")
    exit 1
}
