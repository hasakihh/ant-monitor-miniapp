<script>
import { restoreSession } from '@/src/auth/session.js'

export default {
  onLaunch() {
    restoreSession()
  }
}
</script>

<style>
@import "./styles/tokens.css";
@import "./styles/base.css";
@import "./styles/utilities.css";
</style>
