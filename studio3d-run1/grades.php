<?php
// Colour of the print, per design (ffmpeg filters on the rendered pictures). A design without an entry stays as it was rendered.
// Night scenes keep single bright pixels from moonlight on water; "fireflies" swaps only a pixel far brighter than its 3×3 median,
// so edges and paper fibres stay sharp while the speckles (and their flicker from frame to frame) go.
$fireflies = "split[a][b];[b]median=radius=1[m];[a][m]blend=all_expr='if(gt(A-B\\,24)\\,B\\,A)'";
return [
    'birthday-pop' => "curves=all='0/0 0.25/0.26 0.6/0.68 0.85/0.94 1/1',eq=saturation=1.12",
    'midnight-glow' => $fireflies,
];
