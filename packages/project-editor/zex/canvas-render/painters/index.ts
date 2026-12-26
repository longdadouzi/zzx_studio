import { ZexPainter } from "../types";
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

export const PAINTERS: { [widgetType: string]: ZexPainter } = {
    ZexLabelWidget: paintLabel,
    ZexCircleWidget: paintCircle,
    ZexRingWidget: paintRing,
    ZexPolygonWidget: paintPolygon,
    ZexAnalogClockWidget: paintAnalogClock,
    ZexStatusBarWidget: paintStatusBar,
    ZexTextBoxWidget: paintTextBox,
    ZexTextEditWidget: paintTextEdit,
    ZexNumberKbdWidget: paintNumberKbd,
    ZexTextListWidget: paintTextList,
    ZexListWidget: paintList,
    ZexMessageBoxWidget: paintMessageBox,
    ZexSpinboxWidget: paintStepper,
    ZexColorwheelWidget: paintColorwheel,
    ZexImageWidget: paintImage,
    ZexAnimationImageWidget: paintAnimImage,
    ZexSpectrumWidget: paintSpectrum,
    ZexBarWidget: paintBar,
    ZexStatusIndicatorWidget: paintStatusIndicator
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
