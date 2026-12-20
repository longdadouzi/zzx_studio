import { ProjectType } from "project-editor/project/project";
import { createPidActionComponent } from "project-editor/zzx/pid-action";

////////////////////////////////////////////////////////////////////////////////

/** V3 PID 控制器：与 V1 同一套实现，只是工程类型不同 */

export const ZzxV3PidActionComponent = createPidActionComponent(
    "ZzxV3PidActionComponent",
    ProjectType.ZZX_V3
);
