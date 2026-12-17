import { POSTHOG_INTERNAL_TAG } from "@/lib/internalVisitor"

/**
 * PostHog (org "Fruition Services", project "fruitionservices.io" 693212, US
 * cloud): product analytics, replay, heatmaps, web vitals. The phc_ key is a
 * public ingestion key. Honours the fruition-visitor-consent gate (keep in sync
 * with src/components/CookieNotice.tsx), skips the portal and Studio, masks
 * every input, and tags staff/QA browsers `internal: true`.
 * Loaded by the root layout and, via POSTHOG_LANDING_HEAD, by the ad landing
 * pages, which bypass the layout.
 */
export const POSTHOG_KEY = "phc_kQrn7uDvZwqM3ufvBn2QmP7Lm97RscjApS7gbcKMF6dt"
export const POSTHOG_LOADER = `(function(){try{if(window.localStorage.getItem("fruition-visitor-consent")==="declined")return;}catch(e){}
if(/^\\/(internal|studio)(\\/|$)/.test(window.location.pathname))return;
!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
posthog.init("${POSTHOG_KEY}",{api_host:"https://us.i.posthog.com",ui_host:"https://us.posthog.com",defaults:"2025-05-24",person_profiles:"identified_only",session_recording:{maskAllInputs:true}});
${POSTHOG_INTERNAL_TAG}
})();`

/** Head snippet for the ad landing pages: the loader plus a booking_scheduled event on a Calendly booking, like BookingEventTracker. */
export const POSTHOG_LANDING_HEAD = `<script>(function(){
window.addEventListener("message",function(e){try{if(e.origin!=="https://calendly.com")return;if(!e.data||e.data.event!=="calendly.event_scheduled")return;if(window.posthog)posthog.capture("booking_scheduled",{page_path:location.pathname});}catch(err){}});
${POSTHOG_LOADER}
})();</script>`
