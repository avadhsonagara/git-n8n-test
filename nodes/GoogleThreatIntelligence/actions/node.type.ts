import type { AllEntities } from 'n8n-workflow';

type NodeMap = {
	iocEnrichment: 'getIpReport' | 'getDomainReport' | 'getUrlReport' | 'getFileReport';
	vulnerability: 'getVulnerability' | 'listVulnerabilities';
	asm: 'getAllAsmAlerts' | 'getAsmAlert' | 'updateAsmAlertStatus' | 'getAsmProjects';
	dtm: 'getAllDtmAlerts' | 'getDtmAlert' | 'updateDtmAlertStatus';
	publicScanning: 'scanFile' | 'scanUrl' | 'getAnalysis';
	privateScanning:
		| 'scanPrivateFile'
		| 'scanPrivateUrl'
		| 'getPrivateAnalysis'
		| 'getPrivateFileReport'
		| 'getPrivateUrlReport';
	feedIngestion: 'getIocStream' | 'getLatestThreatList' | 'getHourlyThreatList';
	rsAlert:
		| 'getAllRsAlerts'
		| 'getRsAlert'
		| 'getRsAlertDocument'
		| 'listRsAlertFindings'
		| 'getRsAlertFinding'
		| 'updateRsAlertStatus';
};

export type GtiType = AllEntities<NodeMap>;
