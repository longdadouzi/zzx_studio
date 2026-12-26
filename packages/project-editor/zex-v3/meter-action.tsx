import { ProjectType } from "project-editor/project/project";
import { createMeterActionComponent } from "project-editor/zex/meter-action";

////////////////////////////////////////////////////////////////////////////////

/** V3 计量表：与 V1 同一套实现，只是工程类型不同 */

export const ZexV3MeterActionComponent = createMeterActionComponent(
    "ZexV3MeterActionComponent",
    ProjectType.ZEX_V3
);
