<?php
declare(strict_types=1);
/**
 * Dev tool: downloads the self-hosted fonts and writes public/assets/css/fonts.css.
 *   php bin/fetch-fonts.php
 * Everything is SIL Open Font License 1.1 (Google Fonts). "latin" covers English, Filipino (ñ) and Spanish names;
 * the interface face also carries "latin-ext" for other European names. Pages load only the faces they use.
 */
$families = [ // name in our CSS => [Google Fonts request, subsets]
    'Google Sans Flex' => ['Google+Sans+Flex:wght@400..800', ['latin', 'latin-ext']],  // the whole interface
    'Lorcove Wide' => ['Google+Sans+Flex:wdth,wght@151,300', ['latin']],                // the same face, wide and light: evening titles
    'Lorcove Round' => ['Google+Sans+Flex:wght,ROND@800,100', ['latin']],               // the same face, bold and rounded: birthdays
    'Lorcove Punch' => ['Google+Sans+Flex:wdth,wght@50,900', ['latin']],                // the same face, narrow and black: the Fun fight page
    'Instrument Serif' => ['Instrument+Serif:ital@0;1', ['latin']],                     // names on weddings and christenings
    'Great Vibes' => ['Great+Vibes', ['latin']],                                        // hand script (Premium)
];
$root = dirname(__DIR__); $outDir = "$root/public/assets/fonts"; @mkdir($outDir, 0775, true);
$ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Safari/537.36';
$get = function (string $url) use ($ua): string {
    $ch = curl_init($url); curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_USERAGENT => $ua, CURLOPT_TIMEOUT => 30]);
    $body = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_RESPONSE_CODE); curl_close($ch);
    if (!is_string($body) || $code !== 200) throw new RuntimeException("GET $url failed ($code)");
    return $body;
};
$css = "/* Self-hosted fonts, SIL Open Font License 1.1 (see fonts/OFL.txt). Written by bin/fetch-fonts.php */\n"; $used = ['OFL.txt'];
foreach ($families as $name => [$spec, $keep]) {
    preg_match_all('#/\*\s*([a-z-]+)\s*\*/\s*@font-face\s*\{(.*?)\}#s', $get("https://fonts.googleapis.com/css2?family=$spec&display=swap"), $m, PREG_SET_ORDER);
    foreach ($m as [, $subset, $body]) {
        if (!in_array($subset, $keep, true)) continue;
        preg_match('#font-style:\s*(\w+)#', $body, $st); preg_match('#font-weight:\s*([\d ]+)#', $body, $wt); preg_match('#src:\s*url\(([^)]+)\)#', $body, $src); preg_match('#unicode-range:\s*([^;]+);#', $body, $ur);
        $file = strtolower(str_replace(' ', '-', $name)) . ($st[1] === 'italic' ? '-italic' : '') . ($subset === 'latin' ? '' : '-ext') . '.woff2';
        file_put_contents("$outDir/$file", $get($src[1])); $used[] = $file;
        $css .= "@font-face{font-family:'$name';font-style:{$st[1]};font-weight:" . trim($wt[1]) . ";font-display:swap;src:url(../fonts/$file) format('woff2');unicode-range:" . preg_replace('/\s+/', '', $ur[1]) . "}\n";
        printf("%-34s %5.1f KB\n", $file, filesize("$outDir/$file") / 1024);
    }
}
// a system face stretched to the same measure, so text does not jump when the real one arrives
$css .= "@font-face{font-family:'GSF Fallback';src:local('Segoe UI'),local('Roboto'),local('Arial');size-adjust:99%;ascent-override:97%;descent-override:26%;line-gap-override:0%}\n";
file_put_contents("$root/public/assets/css/fonts.css", $css);
file_put_contents("$outDir/OFL.txt", "All font files in this directory are licensed under the SIL Open Font License, Version 1.1.\nGoogle Sans Flex (also served here as \"Lorcove Wide\", \"Lorcove Round\" and \"Lorcove Punch\", three fixed cuts of it), Instrument Serif, Great Vibes.\nhttps://openfontlicense.org\n");
foreach (glob("$outDir/*") as $f) if (!in_array(basename($f), $used, true)) { unlink($f); echo 'removed ', basename($f), "\n"; }
