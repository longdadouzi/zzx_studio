import { ZzxPainter } from "../types";
import { paintAnalogClock } from "./gauges";
import { paintNumberKbd } from "./panels";
import { paintList } from "./list";
import { paintMessageBox } from "./msgbox";
import { paintStepper } from "./stepper";
import { paintCircle, paintPolygon, paintRing } from "./shapes";
import { paintColorwheel } from "./colorwheel";
import { paintSpectrum } from "./spectrum";
import { paintBar } from "./bar";
import { paintStatusIndicator } from "./statusindicator";
import { paintImage, paintAnimImage } from "./image";
import {
    paintLabel,
    paintStatusBar,
    paintTextBox,
    paintTextEdit,
    paintTextList
} from "./texts";

////////////////////////////////////////////////////////////////////////////////
// 画布自绘的控件表 —— 只放设备端有、图形引擎没有的控件
// Box / ScrollView 是容器：子控件还要靠图形引擎画，所以不进这张表
////////////////////////////////////////////////////////////////////////////////

export const PAINTERS: { [widgetType: string]: ZzxPainter } = {
    ZzxLabelWidget: paintLabel,
    ZzxCircleWidget: paintCircle,
    ZzxRingWidget: paintRing,
    ZzxPolygonWidget: paintPolygon,
    ZzxAnalogClockWidget: paintAnalogClock,
    ZzxStatusBarWidget: paintStatusBar,
    ZzxTextBoxWidget: paintTextBox,
    ZzxTextEditWidget: paintTextEdit,
    ZzxNumberKbdWidget: paintNumberKbd,
    ZzxTextListWidget: paintTextList,
    ZzxListWidget: paintList,
    ZzxMessageBoxWidget: paintMessageBox,
    ZzxSpinboxWidget: paintStepper,
    ZzxColorwheelWidget: paintColorwheel,
    ZzxImageWidget: paintImage,
    ZzxAnimationImageWidget: paintAnimImage,
    ZzxSpectrumWidget: paintSpectrum,
    ZzxBarWidget: paintBar,
    ZzxStatusIndicatorWidget: paintStatusIndicator
};

export { paintCircle, paintRing, paintPolygon };
export { paintAnalogClock };
export { paintLabel, paintStatusBar, paintTextBox, paintTextEdit, paintTextList };
export { paintNumberKbd };
export { paintMessageBox };
export { paintStepper };
export { paintColorwheel };
export { paintImage, paintAnimImage };
export { paintSpectrum };
export { paintBar };
export { paintStatusIndicator };
