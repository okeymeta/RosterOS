// eslint-disable-next-line import/no-unassigned-import
import "utils/polyfills";
import { type AppProps } from "next/app";
import { ErrorBoundary } from "components/pages/ErrorBoundary";
import RosterBoot from "components/system/RosterBoot";
import RosterBridge from "components/system/RosterBridge";
import RosterSleep from "components/system/RosterSleep";
import Metadata from "components/pages/Metadata";
import StyledApp from "components/pages/StyledApp";
import { FileSystemProvider } from "contexts/fileSystem";
import { MenuProvider } from "contexts/menu";
import { ProcessProvider } from "contexts/process";
import { SessionProvider } from "contexts/session";
import { ViewportProvider } from "contexts/viewport";

const App: FC<AppProps> = ({ Component: Index, pageProps }) => (
  <ViewportProvider>
    <ProcessProvider>
      <FileSystemProvider>
        <SessionProvider>
          <ErrorBoundary>
            <RosterBoot />
            <RosterSleep />
            <Metadata />
            <StyledApp>
              <RosterBridge />
              <MenuProvider>
                <Index {...pageProps} />
              </MenuProvider>
            </StyledApp>
          </ErrorBoundary>
        </SessionProvider>
      </FileSystemProvider>
    </ProcessProvider>
  </ViewportProvider>
);

export default App;
