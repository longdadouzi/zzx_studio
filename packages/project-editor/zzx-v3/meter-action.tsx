import { ProjectType } from "project-editor/project/project";
import { createMeterActionComponent } from "project-editor/zzx/meter-action";

////////////////////////////////////////////////////////////////////////////////

/** V3 计量表：与 V1 同一套实现，只是工程类型不同 */

export const ZzxV3MeterActionComponent = createMeterActionComponent(
    "ZzxV3MeterActionComponent",
    ProjectType.ZZX_V3
);
