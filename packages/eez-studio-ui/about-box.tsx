import React from "react";
import { observer } from "mobx-react";

import { formatDateTimeLong } from "eez-studio-shared/util";
import { showDialog, Dialog } from "eez-studio-ui/dialog";
import { _ } from "eez-studio-shared/i18n";

import { settingsController } from "home/settings";

const AboutBox = observer(
    class AboutBox extends React.Component {
        packageJSON: {
            version: string;
        };

        constructor(props: any) {
            super(props);

            this.packageJSON = require("../../package.json");
        }

        render() {
            var fs = require("fs");
            var stats = fs.statSync(process.execPath);
            var mtime = new Date(stats.mtime);

            const sourceRepoUrl = "https://github.com/longdadouzi/zzx_studio";
            const sourceTagUrl = `${sourceRepoUrl}/tree/v${this.packageJSON.version}`;

            return (
                <Dialog cancelButtonText={_("dialog.close")}>
                    <div className="EezStudio_AboutBox">
                        <div className="EezStudio_Logo">
                            <img
                                src={
                                    settingsController.isDarkTheme
                                        ? "../eez-studio-ui/_images/eez_studio_logo_with_title_dark.png"
                                        : "../eez-studio-ui/_images/eez_studio_logo_with_title.png"
                                }
                                style={{ width: 261, height: 72 }}
                            ></img>
                        </div>

                        <div className="EezStudio_Version">
                            {_("about.version")} {this.packageJSON.version}
                        </div>

                        <div className="EezStudio_BuildDate">
                            {_("about.buildDate")} {formatDateTimeLong(mtime)}
                        </div>

                        <div className="EezStudio_SourceCode">
                            {_("about.sourceCode")}:{" "}
                            <a
                                href={sourceRepoUrl}
                                target="_blank"
                                rel="noreferrer"
                            >
                                {sourceRepoUrl}
                            </a>
                        </div>

                        <div className="EezStudio_SourceCode">
                            {_("about.sourceCodeForVersion")}{" "}
                            <a
                                href={sourceTagUrl}
                                target="_blank"
                                rel="noreferrer"
                            >
                                v{this.packageJSON.version}
                            </a>
                        </div>

                        <div className="EezStudio_License">
                            {_("about.license")}: GPL-3.0
                        </div>

                        <div className="EezStudio_Modified">
                            {_("about.modifiedVersion")}
                        </div>

                        <div className="EezStudio_ModifiedDate">
                            {_("about.modifiedDate")} {formatDateTimeLong(mtime)}
                        </div>
                    </div>
                </Dialog>
            );
        }
    }
);

export function showAboutBox() {
    showDialog(<AboutBox />);
}
