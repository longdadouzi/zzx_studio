////////////////////////////////////////////////////////////////////////////////
//
// SGL (Simple Graphics Library) image formats and compression options.
//
// The values mirror the SGL firmware SDK (sgl_types.h) so that the project
// file describes the image assets the way the firmware expects them:
//
//   sgl_pixmap_t pixmap = {
//       .width  = 142,
//       .height = 69,
//       .format = SGL_PIXMAP_FMT_RGB565,
//       .bitmap = <pixel data>
//   };
//
////////////////////////////////////////////////////////////////////////////////

export const SGL_PIXMAP_FMT_NONE = 0;
export const SGL_PIXMAP_FMT_RGB332 = 1;
export const SGL_PIXMAP_FMT_ARGB2222 = 2;
export const SGL_PIXMAP_FMT_RGB565 = 3;
export const SGL_PIXMAP_FMT_ARGB4444 = 4;
export const SGL_PIXMAP_FMT_RGB888 = 5;
export const SGL_PIXMAP_FMT_ARGB8888 = 6;
export const SGL_PIXMAP_FMT_RLE_RGB332 = 7;
export const SGL_PIXMAP_FMT_RLE_ARGB2222 = 8;
export const SGL_PIXMAP_FMT_RLE_RGB565 = 9;
export const SGL_PIXMAP_FMT_RLE_ARGB4444 = 10;
export const SGL_PIXMAP_FMT_RLE_RGB888 = 11;
export const SGL_PIXMAP_FMT_RLE_ARGB8888 = 12;
export const SGL_PIXMAP_FMT_QOI_RGB565 = 13;
export const SGL_PIXMAP_FMT_ARGB8565 = 14;
export const SGL_PIXMAP_FMT_RLE_RGBA5658 = 15;

////////////////////////////////////////////////////////////////////////////////

export type SglColorFormat =
    | "RGB888"
    | "ARGB8888"
    | "RGB565"
    | "ARGB8565"
    | "RGB332"
    | "ARGB4444"
    | "ARGB2222";

export type SglCompression = "NONE" | "RLE" | "QOI";

export const SGL_COLOR_FORMATS: { id: SglColorFormat; label: string }[] = [
    { id: "RGB888", label: "RGB888" },
    { id: "ARGB8888", label: "ARGB8888" },
    { id: "RGB565", label: "RGB565" },
    { id: "ARGB8565", label: "ARGB8565" },
    { id: "RGB332", label: "RGB332" },
    { id: "ARGB4444", label: "ARGB4444" },
    { id: "ARGB2222", label: "ARGB2222" }
];

export const SGL_COMPRESSIONS: { id: SglCompression; label: string }[] = [
    { id: "NONE", label: "No compression" },
    { id: "RLE", label: "RLE compression" },
    { id: "QOI", label: "QOI compression" }
];

export const DEFAULT_SGL_COLOR_FORMAT: SglColorFormat = "RGB565";
export const DEFAULT_SGL_COMPRESSION: SglCompression = "NONE";

////////////////////////////////////////////////////////////////////////////////

const COLOR_FORMAT_PIXMAP_FMT: { [key in SglColorFormat]: number } = {
    RGB332: SGL_PIXMAP_FMT_RGB332,
    ARGB2222: SGL_PIXMAP_FMT_ARGB2222,
    RGB565: SGL_PIXMAP_FMT_RGB565,
    ARGB4444: SGL_PIXMAP_FMT_ARGB4444,
    RGB888: SGL_PIXMAP_FMT_RGB888,
    ARGB8888: SGL_PIXMAP_FMT_ARGB8888,
    ARGB8565: SGL_PIXMAP_FMT_ARGB8565
};

const RLE_PIXMAP_FMT: { [key in SglColorFormat]: number } = {
    RGB332: SGL_PIXMAP_FMT_RLE_RGB332,
    ARGB2222: SGL_PIXMAP_FMT_RLE_ARGB2222,
    RGB565: SGL_PIXMAP_FMT_RLE_RGB565,
    ARGB4444: SGL_PIXMAP_FMT_RLE_ARGB4444,
    RGB888: SGL_PIXMAP_FMT_RLE_RGB888,
    ARGB8888: SGL_PIXMAP_FMT_RLE_ARGB8888,
    ARGB8565: SGL_PIXMAP_FMT_RLE_RGBA5658
};

// QOI is implemented in SGL only for RGB565 images
export const SGL_QOI_COLOR_FORMAT: SglColorFormat = "RGB565";

////////////////////////////////////////////////////////////////////////////////

export function isSglColorFormat(value: any): value is SglColorFormat {
    return (
        typeof value == "string" &&
        Object.prototype.hasOwnProperty.call(COLOR_FORMAT_PIXMAP_FMT, value)
    );
}

export function isSglCompression(value: any): value is SglCompression {
    return value == "NONE" || value == "RLE" || value == "QOI";
}

export function isSglCompressionSupported(
    colorFormat: SglColorFormat,
    compression: SglCompression
) {
    if (compression == "NONE") {
        return true;
    }

    if (compression == "QOI") {
        return colorFormat == SGL_QOI_COLOR_FORMAT;
    }

    // RLE compression is available for all the color formats
    return RLE_PIXMAP_FMT[colorFormat] != undefined;
}

// only the RGB565 based color formats are affected by the byte swap
export function isSglRgb565ColorFormat(colorFormat: SglColorFormat) {
    return colorFormat == "RGB565" || colorFormat == "ARGB8565";
}

export function getSglPixmapFormat(
    colorFormat: SglColorFormat,
    compression: SglCompression
) {
    if (compression == "QOI") {
        return SGL_PIXMAP_FMT_QOI_RGB565;
    }

    if (compression == "RLE") {
        return (
            RLE_PIXMAP_FMT[colorFormat] ?? COLOR_FORMAT_PIXMAP_FMT[colorFormat]
        );
    }

    return COLOR_FORMAT_PIXMAP_FMT[colorFormat];
}
