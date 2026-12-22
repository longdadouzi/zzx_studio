////////////////////////////////////////////////////////////////////////////////
//
// ZZX image formats and compression options.
//
// The values mirror the device firmware image format table so that the project
// file describes the image assets the way the firmware expects them:
//
//   pixmap = {
//       .width  = 142,
//       .height = 69,
//       .format = ZZX_PIXMAP_FMT_RGB565,
//       .bitmap = <pixel data>
//   };
//
////////////////////////////////////////////////////////////////////////////////

export const ZZX_PIXMAP_FMT_NONE = 0;
export const ZZX_PIXMAP_FMT_RGB332 = 1;
export const ZZX_PIXMAP_FMT_ARGB2222 = 2;
export const ZZX_PIXMAP_FMT_RGB565 = 3;
export const ZZX_PIXMAP_FMT_ARGB4444 = 4;
export const ZZX_PIXMAP_FMT_RGB888 = 5;
export const ZZX_PIXMAP_FMT_ARGB8888 = 6;
export const ZZX_PIXMAP_FMT_RLE_RGB332 = 7;
export const ZZX_PIXMAP_FMT_RLE_ARGB2222 = 8;
export const ZZX_PIXMAP_FMT_RLE_RGB565 = 9;
export const ZZX_PIXMAP_FMT_RLE_ARGB4444 = 10;
export const ZZX_PIXMAP_FMT_RLE_RGB888 = 11;
export const ZZX_PIXMAP_FMT_RLE_ARGB8888 = 12;
export const ZZX_PIXMAP_FMT_QOI_RGB565 = 13;
export const ZZX_PIXMAP_FMT_ARGB8565 = 14;
export const ZZX_PIXMAP_FMT_RLE_RGBA5658 = 15;

////////////////////////////////////////////////////////////////////////////////

export type ZzxColorFormat =
    | "RGB888"
    | "ARGB8888"
    | "RGB565"
    | "ARGB8565"
    | "RGB332"
    | "ARGB4444"
    | "ARGB2222";

export type ZzxCompression = "NONE" | "RLE" | "QOI";

export const ZZX_COLOR_FORMATS: { id: ZzxColorFormat; label: string }[] = [
    { id: "RGB888", label: "RGB888" },
    { id: "ARGB8888", label: "ARGB8888" },
    { id: "RGB565", label: "RGB565" },
    { id: "ARGB8565", label: "ARGB8565" },
    { id: "RGB332", label: "RGB332" },
    { id: "ARGB4444", label: "ARGB4444" },
    { id: "ARGB2222", label: "ARGB2222" }
];

export const ZZX_COMPRESSIONS: { id: ZzxCompression; label: string }[] = [
    { id: "NONE", label: "No compression" },
    { id: "RLE", label: "RLE compression" },
    { id: "QOI", label: "QOI compression" }
];

export const DEFAULT_ZZX_COLOR_FORMAT: ZzxColorFormat = "RGB565";
export const DEFAULT_ZZX_COMPRESSION: ZzxCompression = "NONE";

////////////////////////////////////////////////////////////////////////////////

const COLOR_FORMAT_PIXMAP_FMT: { [key in ZzxColorFormat]: number } = {
    RGB332: ZZX_PIXMAP_FMT_RGB332,
    ARGB2222: ZZX_PIXMAP_FMT_ARGB2222,
    RGB565: ZZX_PIXMAP_FMT_RGB565,
    ARGB4444: ZZX_PIXMAP_FMT_ARGB4444,
    RGB888: ZZX_PIXMAP_FMT_RGB888,
    ARGB8888: ZZX_PIXMAP_FMT_ARGB8888,
    ARGB8565: ZZX_PIXMAP_FMT_ARGB8565
};

const RLE_PIXMAP_FMT: { [key in ZzxColorFormat]: number } = {
    RGB332: ZZX_PIXMAP_FMT_RLE_RGB332,
    ARGB2222: ZZX_PIXMAP_FMT_RLE_ARGB2222,
    RGB565: ZZX_PIXMAP_FMT_RLE_RGB565,
    ARGB4444: ZZX_PIXMAP_FMT_RLE_ARGB4444,
    RGB888: ZZX_PIXMAP_FMT_RLE_RGB888,
    ARGB8888: ZZX_PIXMAP_FMT_RLE_ARGB8888,
    ARGB8565: ZZX_PIXMAP_FMT_RLE_RGBA5658
};

// QOI is implemented only for RGB565 images
export const ZZX_QOI_COLOR_FORMAT: ZzxColorFormat = "RGB565";

////////////////////////////////////////////////////////////////////////////////

export function isZzxColorFormat(value: any): value is ZzxColorFormat {
    return (
        typeof value == "string" &&
        Object.prototype.hasOwnProperty.call(COLOR_FORMAT_PIXMAP_FMT, value)
    );
}

export function isZzxCompression(value: any): value is ZzxCompression {
    return value == "NONE" || value == "RLE" || value == "QOI";
}

export function isZzxCompressionSupported(
    colorFormat: ZzxColorFormat,
    compression: ZzxCompression
) {
    if (compression == "NONE") {
        return true;
    }

    if (compression == "QOI") {
        return colorFormat == ZZX_QOI_COLOR_FORMAT;
    }

    // RLE compression is available for all the color formats
    return RLE_PIXMAP_FMT[colorFormat] != undefined;
}

// only the RGB565 based color formats are affected by the byte swap
export function isZzxRgb565ColorFormat(colorFormat: ZzxColorFormat) {
    return colorFormat == "RGB565" || colorFormat == "ARGB8565";
}

export function getZzxPixmapFormat(
    colorFormat: ZzxColorFormat,
    compression: ZzxCompression
) {
    if (compression == "QOI") {
        return ZZX_PIXMAP_FMT_QOI_RGB565;
    }

    if (compression == "RLE") {
        return (
            RLE_PIXMAP_FMT[colorFormat] ?? COLOR_FORMAT_PIXMAP_FMT[colorFormat]
        );
    }

    return COLOR_FORMAT_PIXMAP_FMT[colorFormat];
}
