import React from "react";
import PropTypes from "prop-types";
import { connect } from "react-redux";
import cx from "classnames";
import FadeSpeedSelect from "../forms/FadeSpeedSelect";
import Button, { DropdownButton } from "../library/Button";
import { MenuItem } from "../library/Menu";
import { FormField } from "../library/Forms";
import { TriangleIcon } from "../library/Icons";
import l10n from "../../lib/helpers/l10n";
import { sceneSelectors } from "../../store/features/entities/entitiesState";
import entitiesActions from "../../store/features/entities/entitiesActions";

// The automatic Fade In of a scene (GB Studio 3.2.1's ScriptEventAutoFade):
// drawn like an event, where the compiler adds it in the On Init script, with
// "disable" in its menu; or, when disabled, as a warning with the button which
// brings it back.
const ScriptEventAutoFade = ({ sceneId, speed, collapsed, editScene }) => {
  const edit = (changes) => editScene({ sceneId, changes });
  const setSpeed = (autoFadeSpeed) => edit({ autoFadeSpeed });

  if (speed === null) {
    return (
      <div className="ScriptEventAutoFadeWarning">
        <strong>{l10n("FIELD_AUTOMATIC_FADE_IN_DISABLED")}</strong>
        <div>
          {l10n("FIELD_AUTOMATIC_FADE_IN_DISABLED_INFO", {
            eventName: l10n("EVENT_FADE_IN"),
          })}
        </div>
        <Button small onClick={() => setSpeed(1)}>
          {l10n("FIELD_ENABLE_AUTOMATIC_FADE_IN")}
        </Button>
      </div>
    );
  }

  const open = !collapsed;

  return (
    <div className="ScriptEditorEvent ScriptEventAutoFade">
      <div className="ScriptEditorEvent__Content">
        <div
          className={cx("ScriptEditorEvent__Command", {
            "ScriptEditorEvent__Command--Open": open,
          })}
          onClick={() => edit({ autoFadeEventCollapse: open })}
        >
          <TriangleIcon />{" "}
          <span>
            {l10n("EVENT_FADE_IN")} ({l10n("FIELD_AUTOMATIC")})
          </span>
        </div>
        <div className="ScriptEditorEvent__Dropdown">
          <DropdownButton small transparent right>
            <MenuItem onClick={() => setSpeed(null)}>
              {l10n("FIELD_DISABLE_AUTOMATIC_FADE_IN")}
            </MenuItem>
          </DropdownButton>
        </div>
        {open && (
          <div className="ScriptEventForm">
            <FormField>
              <FadeSpeedSelect
                id="sceneAutoFade"
                allowNone
                value={speed}
                onChange={(e) => setSpeed(Number(e.currentTarget.value))}
              />
            </FormField>
          </div>
        )}
      </div>
    </div>
  );
};

ScriptEventAutoFade.propTypes = {
  sceneId: PropTypes.string.isRequired,
  speed: PropTypes.number,
  collapsed: PropTypes.bool,
  editScene: PropTypes.func.isRequired,
};

ScriptEventAutoFade.defaultProps = {
  speed: null,
  collapsed: false,
};

function mapStateToProps(state, props) {
  const scene = sceneSelectors.selectById(state, props.sceneId);
  const speed = scene ? scene.autoFadeSpeed : null;
  return {
    speed: speed === undefined ? 1 : speed,
    collapsed: !!(scene && scene.autoFadeEventCollapse),
  };
}

export default connect(mapStateToProps, {
  editScene: entitiesActions.editScene,
})(ScriptEventAutoFade);
