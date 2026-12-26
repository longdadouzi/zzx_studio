import { ProjectType } from "project-editor/project/project";
import { createPidActionComponent } from "project-editor/zex/pid-action";

////////////////////////////////////////////////////////////////////////////////

/** V3 PID 控制器：与 V1 同一套实现，只是工程类型不同 */

export const ZexV3PidActionComponent = createPidActionComponent(
    "ZexV3PidActionComponent",
    ProjectType.ZEX_V3
);
