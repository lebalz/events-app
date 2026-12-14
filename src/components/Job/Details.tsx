import Translate, { translate } from '@docusaurus/Translate';
import { JobType } from '@site/src/api/job';
import Job, { ImportJob as ImportJobModel, SyncJob } from '@site/src/models/Job';
import CodeBlock from '@theme/CodeBlock';
import { observer } from 'mobx-react-lite';
import Badge from '../shared/Badge';
import Button from '../shared/Button';
import DefinitionList from '../shared/DefinitionList';
import ImportJob from './ImportJob';

interface Props {
    job: Job;
}

const Details = observer((props: Props) => {
    const { job } = props;
    return (
        <div>
            <div>
                <DefinitionList>
                    <dt>
                        <Translate id="job.id" description="for a single job: ID of the job">
                            ID
                        </Translate>
                    </dt>
                    <dd>{job.id}</dd>
                    <dt>
                        <Translate id="job.state" description="for a single job: state of the job">
                            Status
                        </Translate>
                    </dt>
                    <dd>{job.state}</dd>
                    {job.type === JobType.IMPORT && (
                        <>
                            <dt>
                                <Translate
                                    id="job.filename"
                                    description="for a single job: name of the imported file"
                                >
                                    Dateiname
                                </Translate>
                            </dt>
                            <dd>{(job as ImportJobModel).filename}</dd>
                            <dt>
                                <Translate
                                    id="job.events"
                                    description="for a single job: number of imported events"
                                >
                                    Termine
                                </Translate>
                            </dt>
                            <dd>
                                {(job as ImportJobModel).fullyLoaded ? (
                                    <Badge
                                        text={`${(job as ImportJobModel).events.length}`}
                                        color="primary"
                                    />
                                ) : (
                                    <Button
                                        text={translate({
                                            id: 'job.events.load',
                                            message: 'Laden',
                                            description:
                                                'for a single job: button to load the imported events'
                                        })}
                                        onClick={() => (job as ImportJobModel).loadEvents()}
                                        color="primary"
                                    />
                                )}
                            </dd>
                        </>
                    )}
                    {job.type === JobType.SYNC_UNTIS && (
                        <>
                            <dt>
                                <Translate
                                    id="job.syncDate"
                                    description="for a single job: date of the synced Untis timetable"
                                >
                                    Sync-Datum
                                </Translate>
                            </dt>
                            <dd>{(job as SyncJob).fSyncDate}</dd>
                            <dt>
                                <Translate
                                    id="job.author"
                                    description="for a single job: user who started it"
                                >
                                    Autor:in
                                </Translate>
                            </dt>
                            <dd>{job.user?.displayName ?? '-'}</dd>
                        </>
                    )}
                    <dt>
                        <Translate id="job.createdAt" description="for a single job: creation date">
                            Erstellt am
                        </Translate>
                    </dt>
                    <dd>{job.createdAt.toLocaleString()}</dd>
                    <dt>
                        <Translate id="job.updatedAt" description="for a single job: date of the last update">
                            Aktualisiert am
                        </Translate>
                    </dt>
                    <dd>{job.updatedAt.toLocaleString()}</dd>
                </DefinitionList>
            </div>
            {job.fLog.length > 0 && (
                <CodeBlock language="json" title="log.json">
                    {job.fLog}
                </CodeBlock>
            )}
            {job.type === JobType.IMPORT && (job as ImportJobModel).events.length > 0 && (
                <ImportJob job={job as ImportJobModel} />
            )}
        </div>
    );
});

export default Details;
